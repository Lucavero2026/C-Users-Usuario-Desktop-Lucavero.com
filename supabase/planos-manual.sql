-- Planos do "Filmou, virou manual". Pode rodar mais de uma vez.
-- Ninguém acessa estas tabelas pelo navegador: tudo passa pelo servidor (service_role).

create table if not exists public.manual_contas (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  plano            text        not null default 'gratis',
  status           text        not null default 'ativa' check (status in ('ativa', 'cancelada')),
  usados           int         not null default 0,
  gratis_usados    int         not null default 0,
  extras           int         not null default 0,
  pago_ate         timestamptz,
  contratada_em    timestamptz,
  plano_pendente   text,        -- escolhido, aguardando o primeiro pagamento
  proximo_plano    text,        -- redução que vale a partir da próxima mensalidade
  asaas_cliente    text,
  asaas_assinatura text unique,
  aceite_termos_em timestamptz,
  trava_ate        timestamptz,
  criado_em        timestamptz not null default now()
);

create table if not exists public.manual_cobrancas (
  id             text primary key,  -- id do pagamento no Asaas
  user_id        uuid not null references public.manual_contas(user_id) on delete cascade,
  tipo           text not null check (tipo in ('assinatura', 'upgrade', 'avulso')),
  plano          text,
  plano_anterior text,
  valor          numeric not null,
  status         text not null default 'pendente' check (status in ('pendente', 'paga', 'estornada', 'apagada')),
  criada_em      timestamptz not null default now(),
  paga_em        timestamptz
);
create index if not exists manual_cobrancas_user on public.manual_cobrancas (user_id, criada_em desc);

create table if not exists public.manual_geracoes (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references public.manual_contas(user_id) on delete cascade,
  origem    text not null check (origem in ('gratis', 'plano', 'extra')),
  status    text not null default 'reservada' check (status in ('reservada', 'feita', 'devolvida')),
  audios    int  not null default 0,
  textos    int  not null default 0,
  criada_em timestamptz not null default now()
);
create index if not exists manual_geracoes_user on public.manual_geracoes (user_id, criada_em desc);

alter table public.manual_contas    enable row level security;
alter table public.manual_cobrancas enable row level security;
alter table public.manual_geracoes  enable row level security;
revoke all on public.manual_contas, public.manual_cobrancas, public.manual_geracoes from anon, authenticated;
grant all on public.manual_contas, public.manual_cobrancas, public.manual_geracoes to service_role;

-- Plano que vale agora. Quem não cancelou tem 5 dias de tolerância no atraso.
create or replace function public.manual_plano_atual(c public.manual_contas)
returns text language sql stable set search_path = public as $$
  select case
    when c.pago_ate is not null
     and c.pago_ate + case when c.status = 'ativa' then interval '5 days' else interval '0' end > now()
    then c.plano else 'gratis' end;
$$;

create or replace function public.manual_devolver(p_geracao uuid)
returns void language plpgsql set search_path = public as $$
declare g manual_geracoes;
begin
  update manual_geracoes set status = 'devolvida'
   where id = p_geracao and status = 'reservada' returning * into g;
  if not found then return; end if;
  update manual_contas set
    usados        = case when g.origem = 'plano'  then greatest(usados - 1, 0) else usados end,
    gratis_usados = case when g.origem = 'gratis' then greatest(gratis_usados - 1, 0) else gratis_usados end,
    extras        = case when g.origem = 'extra'  then extras + 1 else extras end
  where user_id = g.user_id;
end $$;

create or replace function public.manual_conta(p_user uuid)
returns jsonb language plpgsql set search_path = public as $$
declare c manual_contas; g uuid;
begin
  insert into manual_contas (user_id) values (p_user) on conflict do nothing;
  perform 1 from manual_contas where user_id = p_user for update;
  -- Quem fechou a página no meio recebe o manual de volta.
  for g in select id from manual_geracoes
            where user_id = p_user and status = 'reservada' and criada_em < now() - interval '30 minutes'
  loop perform manual_devolver(g); end loop;
  select * into c from manual_contas where user_id = p_user;
  return to_jsonb(c) || jsonb_build_object('plano_atual', manual_plano_atual(c));
end $$;

-- Separa um manual da cota antes de gastar com IA. p_limites: {"gratis":1,"essencial":10,...}
create or replace function public.manual_reservar(p_user uuid, p_limites jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare c manual_contas; atual text; lim int; orig text; g uuid; hoje int;
begin
  perform manual_conta(p_user);
  select * into c from manual_contas where user_id = p_user for update;
  atual := manual_plano_atual(c);
  lim := coalesce((p_limites ->> atual)::int, 0);

  select count(*) into hoje from manual_geracoes where user_id = p_user and criada_em > now() - interval '1 day';
  if hoje >= (case when atual = 'gratis' and c.extras = 0 then 4 else 40 end) then
    return jsonb_build_object('erro', 'dia');
  end if;

  if atual = 'gratis' and c.gratis_usados < lim then orig := 'gratis';
  elsif atual <> 'gratis' and c.usados < lim then orig := 'plano';
  elsif c.extras > 0 then orig := 'extra';
  else return jsonb_build_object('erro', 'cota', 'plano', atual);
  end if;

  update manual_contas set
    usados        = usados        + (orig = 'plano')::int,
    gratis_usados = gratis_usados + (orig = 'gratis')::int,
    extras        = extras        - (orig = 'extra')::int
  where user_id = p_user;
  insert into manual_geracoes (user_id, origem) values (p_user, orig) returning id into g;
  return jsonb_build_object('id', g, 'marca', orig = 'gratis');
end $$;

-- Cada manual reservado paga um número limitado de chamadas de IA.
create or replace function public.manual_usar(p_user uuid, p_geracao uuid, p_etapa text)
returns boolean language plpgsql set search_path = public as $$
begin
  update manual_geracoes set
    audios = audios + (p_etapa = 'audio')::int,
    textos = textos + (p_etapa = 'texto')::int
  where id = p_geracao and user_id = p_user and status = 'reservada'
    and criada_em > now() - interval '30 minutes'
    and case p_etapa when 'audio' then audios < 7 when 'texto' then textos < 1 else false end;
  return found;
end $$;

create or replace function public.manual_concluir(p_geracao uuid)
returns void language sql set search_path = public as $$
  update manual_geracoes set status = 'feita' where id = p_geracao and status = 'reservada';
$$;

-- Impede duas contratações ao mesmo tempo (clique duplo, duas abas).
create or replace function public.manual_travar(p_user uuid)
returns boolean language plpgsql set search_path = public as $$
begin
  update manual_contas set trava_ate = now() + interval '40 seconds'
   where user_id = p_user and (trava_ate is null or trava_ate < now());
  return found;
end $$;

create or replace function public.manual_salvar(p_user uuid, p jsonb)
returns void language sql set search_path = public as $$
  update manual_contas c set
    status           = coalesce(p ->> 'status', c.status),
    plano_pendente   = case when p ? 'plano_pendente'   then p ->> 'plano_pendente'   else c.plano_pendente end,
    proximo_plano    = case when p ? 'proximo_plano'    then p ->> 'proximo_plano'    else c.proximo_plano end,
    asaas_cliente    = coalesce(p ->> 'asaas_cliente', c.asaas_cliente),
    asaas_assinatura = coalesce(p ->> 'asaas_assinatura', c.asaas_assinatura),
    aceite_termos_em = coalesce((p ->> 'aceite_termos_em')::timestamptz, c.aceite_termos_em),
    trava_ate        = case when p ? 'trava_ate' then null else c.trava_ate end
  where user_id = p_user;
$$;

create or replace function public.manual_criar_cobranca(p_id text, p_user uuid, p_tipo text, p_plano text, p_valor numeric)
returns void language sql set search_path = public as $$
  insert into manual_cobrancas (id, user_id, tipo, plano, valor) values (p_id, p_user, p_tipo, p_plano, p_valor);
$$;

create or replace function public.manual_apagar_cobranca(p_id text)
returns void language sql set search_path = public as $$
  update manual_cobrancas set status = 'apagada' where id = p_id and status = 'pendente';
$$;

create or replace function public.manual_listar_cobrancas(p_user uuid)
returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(b) order by criada_em desc), '[]') from manual_cobrancas b where user_id = p_user;
$$;

-- A conta do Asaas é dividida com outros sites: devolve nulo para cobranças que não são nossas.
create or replace function public.manual_cobranca(p_id text, p_assinatura text)
returns jsonb language sql stable set search_path = public as $$
  select coalesce(
    (select to_jsonb(b) || jsonb_build_object('assinatura', c.asaas_assinatura)
       from manual_cobrancas b join manual_contas c using (user_id) where b.id = p_id),
    (select jsonb_build_object('tipo', 'assinatura', 'user_id', user_id, 'status', 'pendente', 'assinatura', asaas_assinatura)
       from manual_contas where asaas_assinatura = p_assinatura));
$$;

-- Aplica um pagamento uma única vez, mesmo que o Asaas avise várias.
create or replace function public.manual_pagar(p_id text, p_assinatura text, p_valor numeric, p_vencimento date, p_avulso int)
returns text language plpgsql set search_path = public as $$
declare b manual_cobrancas; c manual_contas; nova boolean;
begin
  if p_assinatura is not null then
    insert into manual_cobrancas (id, user_id, tipo, valor)
    select p_id, user_id, 'assinatura', p_valor from manual_contas where asaas_assinatura = p_assinatura
    on conflict (id) do nothing;
  end if;
  select * into b from manual_cobrancas where id = p_id for update;
  if not found then return 'ignorada'; end if;
  if b.status in ('paga', 'estornada') then return 'repetida'; end if;
  select * into c from manual_contas where user_id = b.user_id for update;

  if b.tipo = 'assinatura' then
    nova := manual_plano_atual(c) = 'gratis';
    b.plano := coalesce(c.plano_pendente, c.proximo_plano, c.plano);
    update manual_contas set
      plano = b.plano, plano_pendente = null, proximo_plano = null, usados = 0,
      pago_ate = greatest(
        coalesce(c.pago_ate, now()),
        (case when nova then greatest(p_vencimento, current_date) else p_vencimento end + interval '1 month')::timestamptz),
      contratada_em = case when nova then now() else c.contratada_em end
    where user_id = c.user_id;
  elsif b.tipo = 'upgrade' then
    update manual_contas set plano = b.plano, proximo_plano = null where user_id = c.user_id;
  else
    update manual_contas set extras = extras + p_avulso where user_id = c.user_id;
  end if;

  update manual_cobrancas set status = 'paga', paga_em = now(), plano = b.plano, plano_anterior = c.plano where id = p_id;
  return 'aplicada';
end $$;

-- Dinheiro devolvido ou contestado: retira o que aquele pagamento tinha liberado.
create or replace function public.manual_estornar(p_id text, p_avulso int)
returns text language plpgsql set search_path = public as $$
declare b manual_cobrancas;
begin
  update manual_cobrancas set status = 'estornada' where id = p_id and status = 'paga' returning * into b;
  if not found then return 'ignorada'; end if;
  if b.tipo = 'assinatura' then
    update manual_contas set pago_ate = now() - interval '6 days', plano = 'gratis', proximo_plano = null where user_id = b.user_id;
  elsif b.tipo = 'upgrade' then
    update manual_contas set plano = b.plano_anterior where user_id = b.user_id and plano = b.plano;
  else
    update manual_contas set extras = greatest(extras - p_avulso, 0) where user_id = b.user_id;
  end if;
  return 'estornada';
end $$;

-- Apaga os dados deste site e mantém o login, que é o mesmo de outros sites.
-- Só fica a contagem do manual grátis já usado, para ele não valer de novo.
create or replace function public.manual_apagar(p_user uuid)
returns void language plpgsql set search_path = public as $$
declare g int;
begin
  delete from manual_contas where user_id = p_user returning gratis_usados into g;
  if g > 0 then
    insert into manual_contas (user_id, gratis_usados) values (p_user, g);
  end if;
end $$;

-- Funções nascem liberadas para todos; aqui só o servidor pode executar.
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'manual\_%'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
