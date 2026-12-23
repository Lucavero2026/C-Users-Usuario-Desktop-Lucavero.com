// node testes/planos.mjs   (antes: npx next build)
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { simular, TOKEN } from "./simulador.mjs";

const SITE = "http://localhost:3102", SIM = "http://localhost:3190";
const sim = await simular(3190, SITE).catch((e) => { console.error("banco:", e.message); process.exit(1); });
const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3102"], {
  stdio: ["ignore", "ignore", "pipe"],
  env: { ...process.env, PLANOS_ATIVOS: "1", SUPABASE_URL: SIM, SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service",
    ASAAS_API_KEY: "teste", ASAAS_URL: `${SIM}/asaas`, ASAAS_WEBHOOK_TOKEN: TOKEN, ANTHROPIC_BASE_URL: SIM, ANTHROPIC_API_KEY: "teste" },
});
let logs = "";
site.stderr.on("data", (d) => (logs += d));
let falhas = 0, feitos = 0, ip = 0, quem = 0;
async function teste(nome, f) {
  try { await f(); feitos++; console.log("ok   ", nome); }
  catch (e) { falhas++; console.log("FALHA", nome, "\n      ", String(e.message).slice(0, 600)); }
}

const h = () => ({ "content-type": "application/json", "x-forwarded-for": `10.0.${ip >> 8}.${ip++ & 255}` });
async function pessoa() {
  const email = `p${++quem}@teste.local`;
  const s = await (await fetch(`${SIM}/auth/v1/signup`, { method: "POST", body: JSON.stringify({ email, password: "12345678" }) })).json();
  const id = s.user.id;
  const api = async (metodo, rota, corpo, extra) => {
    const r = await fetch(SITE + rota, { method: metodo, headers: { ...h(), authorization: `Bearer ${s.access_token}`, ...extra }, body: corpo && JSON.stringify(corpo) });
    return { status: r.status, ...(await r.json()) };
  };
  const eu = {
    id, api,
    conta: () => api("GET", "/api/conta"),
    pedir: (acao, plano) => api("POST", "/api/conta", { acao, plano, nome: "Pessoa Teste", documento: "529.982.247-25", aceite: true }),
    linha: async () => (await sim.db.query("select * from manual_contas where user_id=$1", [id])).rows[0],
    sql: (q) => sim.db.query(q.replaceAll("$eu", `'${id}'`)),
    assinado: async (plano) => { const r = await eu.pedir("assinar", plano); await sim.pagar(r.pagar.split("/").pop()); return eu; },
    manual: async () => {
      const i = await api("POST", "/api/manual/iniciar", {});
      if (!i.geracao) return i;
      const m = await api("POST", "/api/manual", { duracao: 10, trechos: [], quadros: [{ tempo: 1, jpeg: "/9j/" }] }, { "x-geracao": i.geracao });
      return { ...m, geracao: i.geracao, marca: i.marca };
    },
  };
  return eu;
}
const ultimo = (r) => r.pagar.split("/").pop();
const assinaturasDe = (cliente) => Object.values(sim.asaas.assinaturas).filter((s) => s.customer === cliente);

for (let i = 0; i < 60; i++) { if (await fetch(SITE + "/planos").then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 300)); }

await teste("sem login ninguém usa nem vê conta", async () => {
  for (const [m, r] of [["GET", "/api/conta"], ["POST", "/api/manual/iniciar"], ["POST", "/api/manual"], ["POST", "/api/manual/transcrever"]])
    assert.equal((await fetch(SITE + r, { method: m, headers: h() })).status, 401, r);
});
await teste("navegador não acessa tabelas nem funções do banco", async () => {
  for (const papel of ["anon", "authenticated"])
    for (const q of ["select * from manual_contas", "update manual_contas set plano='rede'", "select manual_pagar('x',null,1,current_date,5)", "select manual_conta(gen_random_uuid())", "select manual_apagar(gen_random_uuid())"])
      await assert.rejects(sim.db.transaction(async (t) => { await t.exec(`set local role ${papel}`); await t.query(q); }), /permission denied/, papel + ": " + q);
});
await teste("grátis: 1 manual com marca, o segundo pede plano", async () => {
  const p = await pessoa();
  const a = await p.manual(); assert.equal(a.status, 200); assert.equal(a.marca, true);
  const b = await p.manual(); assert.equal(b.status, 402); assert.equal(b.planos, true);
});
await teste("erro da IA ou vídeo sem tarefa devolve o manual", async () => {
  const p = await pessoa();
  sim.ia("erro"); assert.equal((await p.manual()).status, 502); assert.equal((await p.conta()).usados, 0);
  sim.ia("vazio"); assert.equal((await p.manual()).status, 200); assert.equal((await p.conta()).usados, 0);
  sim.ia("ok"); await p.manual(); assert.equal((await p.conta()).usados, 1);
});
await teste("uma reserva vale um manual só, e só para o dono", async () => {
  const p = await pessoa(), q = await pessoa();
  const m = await p.manual();
  const corpo = { duracao: 10, trechos: [], quadros: [{ tempo: 1, jpeg: "/9j/" }] };
  assert.equal((await p.api("POST", "/api/manual", corpo, { "x-geracao": m.geracao })).status, 409);
  const i = await q.api("POST", "/api/manual/iniciar", {});
  assert.equal((await p.api("POST", "/api/manual", corpo, { "x-geracao": i.geracao })).status, 409);
});
await teste("quem abandona no meio recebe o manual de volta em 30 min", async () => {
  const p = await pessoa(); await p.api("POST", "/api/manual/iniciar", {});
  assert.equal((await p.conta()).usados, 1);
  await p.sql("update manual_geracoes set criada_em = now() - interval '31 minutes' where user_id=$eu");
  assert.equal((await p.conta()).usados, 0);
});
await teste("assinar só libera depois de pagar", async () => {
  const p = await pessoa(); const r = await p.pedir("assinar", "essencial"); assert.ok(r.pagar, JSON.stringify(r));
  let c = await p.conta(); assert.equal(c.plano, "gratis"); assert.equal(c.pendente, "essencial");
  assert.equal(sim.asaas.pagamentos[ultimo(r)].value, 29);
  await sim.pagar(ultimo(r));
  c = await p.conta(); assert.equal(c.plano, "essencial"); assert.equal(c.limite, 10); assert.equal(c.podeDesistir, true);
  const dias = (new Date(c.pagoAte) - Date.now()) / 864e5; assert.ok(dias > 26 && dias < 32, String(dias));
  assert.equal((await p.manual()).marca, false);
});
await teste("aviso repetido não conta duas vezes", async () => {
  const p = await (await pessoa()).assinado("essencial"); await p.manual();
  const antes = await p.linha(); const pg = Object.values(sim.asaas.pagamentos).at(-1);
  assert.equal((await sim.avisar("PAYMENT_CONFIRMED", pg)).resultado, "repetida");
  assert.deepEqual(await p.linha(), antes);
  const a = await p.pedir("avulso"); await sim.pagar(ultimo(a)); await sim.pagar(ultimo(a));
  assert.equal((await p.conta()).extras, 5);
});
await teste("aviso falso não libera: senha errada, ou pagamento ainda aberto", async () => {
  const p = await pessoa(); const r = await p.pedir("assinar", "rede"); const pg = sim.asaas.pagamentos[ultimo(r)];
  const falso = await fetch(`${SITE}/api/asaas/webhook`, { method: "POST", headers: { ...h(), "asaas-access-token": "errado" }, body: JSON.stringify({ payment: pg }) });
  assert.equal(falso.status, 401);
  await sim.avisar("PAYMENT_RECEIVED", { ...pg, status: "RECEIVED" });
  assert.equal((await p.conta()).plano, "gratis");
});
await teste("pagamento do Redadito na mesma conta Asaas é ignorado", async () => {
  assert.equal((await sim.avisar("PAYMENT_RECEIVED", { id: "pay_redadito", subscription: "sub_redadito", customer: "cus_outro" })).resultado, "de outro site");
});
await teste("desistir de um pedido sem pagar e escolher outro não deixa assinatura dupla", async () => {
  const p = await pessoa(); await p.pedir("assinar", "essencial"); await p.pedir("assinar", "equipe");
  const c = (await p.linha()).asaas_cliente; assert.equal(assinaturasDe(c).length, 1); assert.equal(assinaturasDe(c)[0].value, 59);
});
await teste("clique duplo não cria duas assinaturas", async () => {
  const p = await pessoa(); await p.conta();
  const r = await Promise.all([p.pedir("assinar", "essencial"), p.pedir("assinar", "essencial"), p.pedir("assinar", "essencial")]);
  assert.equal(r.filter((x) => x.pagar).length, 1); assert.equal(assinaturasDe((await p.linha()).asaas_cliente).length, 1);
});
await teste("aumentar: cobra a diferença, vale ao pagar, mantém uma assinatura", async () => {
  const p = await (await pessoa()).assinado("essencial"); await p.manual();
  assert.equal((await p.pedir("assinar", "rede")).status, 400);
  await p.pedir("trocar", "rede"); const r = await p.pedir("trocar", "equipe");
  assert.equal(sim.asaas.pagamentos[ultimo(r)].value, 30); assert.equal((await p.conta()).plano, "essencial");
  sim.asaas.falhar = "PUT subscriptions"; assert.equal((await sim.pagar(ultimo(r))).status, 500); sim.asaas.falhar = null;
  await sim.pagar(ultimo(r));
  const c = await p.conta(); assert.equal(c.plano, "equipe"); assert.equal(c.limite, 30); assert.equal(c.usados, 1);
  const s = assinaturasDe((await p.linha()).asaas_cliente); assert.equal(s.length, 1); assert.equal(s[0].value, 59);
  assert.equal(c.cobrancas.filter((b) => b.status === "pendente").length, 0);
});
await teste("diminuir vale na próxima mensalidade e dá para voltar atrás", async () => {
  const p = await (await pessoa()).assinado("equipe"); const l = await p.linha();
  await p.pedir("trocar", "essencial"); let c = await p.conta(); assert.equal(c.plano, "equipe"); assert.equal(c.proximo, "essencial");
  await p.pedir("trocar", "equipe"); c = await p.conta(); assert.equal(c.proximo, null); assert.equal(sim.asaas.assinaturas[l.asaas_assinatura].value, 59);
  await p.pedir("trocar", "essencial"); await p.manual();
  const venc = new Date(l.pago_ate).toISOString().slice(0, 10); const id = sim.renovar(l.asaas_assinatura, venc);
  assert.equal(sim.asaas.pagamentos[id].value, 29); await sim.pagar(id);
  c = await p.conta(); assert.equal(c.plano, "essencial"); assert.equal(c.usados, 0); assert.ok(new Date(c.pagoAte) > new Date(l.pago_ate));
});
await teste("cancelar: para a cobrança e mantém até o fim do período", async () => {
  const p = await (await pessoa()).assinado("essencial"); assert.equal((await p.pedir("cancelar")).status, 200);
  assert.equal(assinaturasDe((await p.linha()).asaas_cliente).length, 0);
  let c = await p.conta(); assert.equal(c.plano, "essencial"); assert.equal(c.cancelada, true); assert.equal((await p.manual()).status, 200);
  await p.sql("update manual_contas set pago_ate = now() - interval '1 minute' where user_id=$eu");
  assert.equal((await p.conta()).plano, "gratis");
});
await teste("cancelar falhando no Asaas não finge que cancelou", async () => {
  const p = await (await pessoa()).assinado("essencial"); sim.asaas.falhar = "DELETE subscriptions";
  assert.equal((await p.pedir("cancelar")).status, 502); sim.asaas.falhar = null; assert.equal((await p.conta()).cancelada, false);
  assert.equal((await p.pedir("cancelar")).status, 200);
});
await teste("cancelou e voltou: só paga quando o período acabar", async () => {
  const p = await (await pessoa()).assinado("essencial"); await p.pedir("cancelar"); const l = await p.linha();
  const r = await p.pedir("assinar", "equipe"); assert.ok(r.mensagem && !r.pagar, JSON.stringify(r));
  const s = assinaturasDe(l.asaas_cliente); assert.equal(s.length, 1);
  assert.equal(s[0].nextDueDate, new Date(l.pago_ate).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }));
  assert.equal((await p.conta()).plano, "essencial");
});
await teste("desistir em 7 dias devolve mensalidade e aumento, menos o avulso", async () => {
  const p = await (await pessoa()).assinado("essencial"); const u = await p.pedir("trocar", "equipe"); await sim.pagar(ultimo(u));
  const a = await p.pedir("avulso"); await sim.pagar(ultimo(a)); const antes = sim.asaas.estornos.length;
  assert.equal((await p.pedir("desistir")).status, 200); assert.equal(sim.asaas.estornos.length - antes, 2);
  const c = await p.conta(); assert.equal(c.plano, "gratis"); assert.equal(c.extras, 5); assert.equal(assinaturasDe((await p.linha()).asaas_cliente).length, 0);
});
await teste("desistir depois de 7 dias não é aceito; no boleto, avisa que é manual", async () => {
  const p = await (await pessoa()).assinado("essencial"); await p.sql("update manual_contas set contratada_em = now() - interval '8 days' where user_id=$eu");
  assert.equal((await p.pedir("desistir")).status, 400);
  const q = await pessoa(); const r = await q.pedir("assinar", "essencial"); await sim.pagar(ultimo(r), "BOLETO");
  assert.match((await q.pedir("desistir")).mensagem, /boleto/);
});
await teste("falha no meio da desistência: tentar de novo conclui sem devolver em dobro", async () => {
  const p = await (await pessoa()).assinado("essencial"); const n = sim.asaas.estornos.length;
  sim.asaas.falhar = "POST payments"; assert.equal((await p.pedir("desistir")).status, 502); sim.asaas.falhar = null;
  assert.equal((await p.pedir("desistir")).status, 200); assert.equal(sim.asaas.estornos.length, n + 1);
});
await teste("atraso: 5 dias de tolerância, depois volta ao grátis; pagar reativa", async () => {
  const p = await (await pessoa()).assinado("essencial"); const l = await p.linha();
  await p.sql("update manual_contas set pago_ate = now() - interval '3 days' where user_id=$eu");
  let c = await p.conta(); assert.equal(c.atrasada, true); assert.equal((await p.manual()).status, 200);
  await p.sql("update manual_contas set pago_ate = now() - interval '6 days', gratis_usados = 1 where user_id=$eu");
  assert.equal((await p.conta()).plano, "gratis"); assert.equal((await p.manual()).status, 402);
  const id = sim.renovar(l.asaas_assinatura, new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10)); await sim.pagar(id);
  c = await p.conta(); assert.equal(c.plano, "essencial"); assert.equal(c.atrasada, false); assert.equal(c.usados, 0);
});
await teste("limite do plano, depois o avulso, depois bloqueia", async () => {
  const p = await (await pessoa()).assinado("essencial"); await p.sql("update manual_contas set usados = 9, extras = 1 where user_id=$eu");
  const r = []; for (let i = 0; i < 3; i++) r.push((await p.manual()).status); assert.deepEqual(r, [200, 200, 402]);
});
await teste("pedidos ao mesmo tempo não furam o limite", async () => {
  const p = await (await pessoa()).assinado("essencial"); await p.sql("update manual_contas set usados = 8 where user_id=$eu");
  const r = await Promise.all(Array.from({ length: 6 }, () => p.api("POST", "/api/manual/iniciar", {}))); assert.equal(r.filter((x) => x.geracao).length, 2);
});
await teste("estorno ou contestação no Asaas retira o plano", async () => {
  const p = await (await pessoa()).assinado("equipe"); const pg = Object.values(sim.asaas.pagamentos).at(-1); pg.status = "CHARGEBACK_REQUESTED";
  await sim.avisar("PAYMENT_CHARGEBACK_REQUESTED", pg); assert.equal((await p.conta()).plano, "gratis");
});
await teste("CPF errado, sem aceite, plano inventado ou ação inventada são recusados", async () => {
  const p = await pessoa(); const base = { acao: "assinar", plano: "essencial", nome: "Pessoa", documento: "52998224725", aceite: true };
  for (const m of [{ documento: "52998224724" }, { documento: "11111111111" }, { aceite: false }, { plano: "gratis" }, { plano: "x" }, { nome: "" }, { acao: "constructor" }])
    assert.equal((await p.api("POST", "/api/conta", { ...base, ...m })).status, 400, JSON.stringify(m));
  assert.equal((await p.api("POST", "/api/conta", { ...base, documento: "68.821.735/0002-09" })).status, 200);
});
await teste("apagar a conta encerra a cobrança, some com os dados e mantém o login e o Redadito", async () => {
  const p = await (await pessoa()).assinado("essencial"), outro = await (await pessoa()).assinado("essencial");
  const c = (await p.linha()).asaas_cliente; await p.manual(); await p.sql("insert into profiles values ($eu)");
  const a = ultimo(await p.pedir("avulso"));
  assert.equal((await p.api("DELETE", "/api/conta")).status, 200);
  assert.equal(assinaturasDe(c).length, 0); assert.equal(sim.asaas.pagamentos[a], undefined); assert.equal(await p.linha(), undefined);
  for (const t of ["manual_cobrancas", "manual_geracoes"]) assert.equal((await p.sql(`select 1 from ${t} where user_id=$eu`)).rows.length, 0, t);
  assert.equal((await p.sql("select 1 from auth.users where id=$eu")).rows.length, 1, "login");
  assert.equal((await p.sql("select 1 from profiles where id=$eu")).rows.length, 1, "Redadito");
  assert.equal((await outro.conta()).plano, "essencial");
  const n = await p.conta(); assert.equal(n.status, 200); assert.equal(n.plano, "gratis"); assert.equal(n.usados, 0); assert.equal(n.cobrancas.length, 0);
  await p.assinado("equipe"); assert.equal((await p.conta()).plano, "equipe");
});
await teste("apagar a conta não devolve o manual grátis já usado, e só ele fica guardado", async () => {
  const p = await pessoa(); await p.manual(); await p.assinado("essencial"); await sim.pagar(ultimo(await p.pedir("avulso")));
  for (let i = 0; i < 2; i++) assert.equal((await p.api("DELETE", "/api/conta")).status, 200);
  const { user_id, criado_em, ...resto } = await p.linha(); assert.equal(user_id, p.id); assert.ok(criado_em);
  assert.deepEqual(Object.entries(resto).filter(([, v]) => v), [["plano", "gratis"], ["status", "ativa"], ["gratis_usados", 1]]);
  assert.equal((await p.manual()).status, 402);
});
await teste("falha no Asaas ao apagar: nada some, e tentar de novo conclui", async () => {
  const p = await (await pessoa()).assinado("essencial"); sim.asaas.falhar = "DELETE subscriptions";
  assert.equal((await p.api("DELETE", "/api/conta")).status, 502); sim.asaas.falhar = null; assert.equal((await p.conta()).plano, "essencial");
  assert.equal((await p.api("DELETE", "/api/conta")).status, 200); assert.equal(await p.linha(), undefined);
});

console.log(`\n${feitos} passaram, ${falhas} falharam`);
if (falhas) console.log(logs.slice(-1500));
site.kill(); sim.fechar(); process.exit(falhas ? 1 : 0);
