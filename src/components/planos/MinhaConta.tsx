"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Field, Input } from "@/components/ui";
import type { Login } from "@/lib/planos/banco";
import { AVULSO, PLANOS, plano, reais, type ContaPublica } from "@/lib/planos/catalogo";
import { Entrar } from "./Entrar";
import { auth, useSessao } from "./sessao";

const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const TIPOS: Record<string, string> = { assinatura: "Mensalidade", upgrade: "Mudança de plano", avulso: "Pacote avulso" };
const STATUS: Record<string, string> = { paga: "Paga", pendente: "Em aberto", estornada: "Devolvida" };

/** O que o cliente está prestes a contratar; precisa ver o resumo antes de confirmar. */
type Compra = { acao: "assinar" | "trocar" | "avulso"; plano?: string };

export function MinhaConta({ login, escolhido, whatsapp }: { login: Login; escolhido?: string; whatsapp: string }) {
  const { sessao, recuperando, terminarRecuperacao } = useSessao(login);
  const token = sessao?.access_token;
  const [conta, setConta] = React.useState<ContaPublica | null>(null);
  const [erro, setErro] = React.useState("");
  const [aviso, setAviso] = React.useState("");
  const [ocupado, setOcupado] = React.useState(false);
  const [compra, setCompra] = React.useState<Compra | null>(
    escolhido === "avulso" ? { acao: "avulso" } : plano(escolhido)?.preco ? { acao: "assinar", plano: escolhido } : null,
  );
  const [dados, setDados] = React.useState({ nome: "", documento: "", aceite: false });

  const chamar = React.useCallback(
    async (metodo: string, corpo?: object) => {
      const res = await fetch("/api/conta", {
        method: metodo,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: corpo && JSON.stringify(corpo),
      });
      const r = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(r.error || "Não deu certo agora. Tente de novo.");
      return r;
    },
    [token],
  );

  const carregar = React.useCallback(async () => {
    try {
      setConta(await chamar("GET"));
    } catch (e) {
      setErro((e as Error).message);
    }
  }, [chamar]);

  // Atualiza também quando a pessoa volta da página de pagamento.
  React.useEffect(() => {
    if (!token) return;
    const aoVoltar = () => document.visibilityState === "visible" && void carregar();
    const t = setTimeout(carregar, 0);
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [token, carregar]);

  async function agir(corpo: object) {
    setErro("");
    setAviso("");
    setOcupado(true);
    try {
      const r = await chamar("POST", corpo);
      if (r.pagar) {
        location.assign(r.pagar);
        return;
      }
      setAviso(r.mensagem || "Pronto.");
      setCompra(null);
      await carregar();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  async function apagar() {
    const perde = [
      pago && "A assinatura é encerrada na hora, sem devolução do período já pago.",
      conta!.extras > 0 && `Você perde ${conta!.extras === 1 ? "o manual que resta" : `os ${conta!.extras} manuais que restam`} do pacote avulso, sem devolução.`,
    ].filter(Boolean).join(" ");
    if (!window.confirm(`Apagar sua conta no Lucavero, com o plano e o histórico de pagamentos? ${perde} Seu e-mail e sua senha continuam valendo no Redadito. Não dá para desfazer.`.replace("  ", " "))) return;
    setOcupado(true);
    try {
      await chamar("DELETE");
      await (await auth(login)).auth.signOut({ scope: "local" });
      location.assign("/planos");
    } catch (e) {
      setErro((e as Error).message);
      setOcupado(false);
    }
  }

  if (sessao === undefined) return <p className="text-muted">Carregando…</p>;
  if (recuperando) return <Entrar key="nova" login={login} inicial="nova" aoSalvarSenha={terminarRecuperacao} />;
  if (!sessao) return <Entrar login={login} inicial={escolhido ? "criar" : "entrar"} />;

  const mensagens = (
    <>
      {erro && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-950/50 dark:text-rose-200">{erro}</p>}
      {aviso && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">{aviso}</p>}
    </>
  );
  if (!conta) return <div>{mensagens}{!erro && <p className="text-muted">Carregando…</p>}</div>;

  const atual = plano(conta.plano)!;
  const pago = atual.preco > 0;
  const assinante = pago && !conta.cancelada;

  const alvo = plano(compra?.plano);
  // Quem já assina e chegou pela página de planos quer trocar, não assinar de novo.
  const acao = compra?.acao === "assinar" && assinante ? "trocar" : compra?.acao;
  const mesmo = acao === "trocar" && alvo?.id === conta.plano;
  if (compra && !mesmo) {
    const sobe = acao === "trocar" && alvo!.preco > atual.preco;
    const cobra = acao === "avulso" ? AVULSO.preco : acao === "trocar" ? (sobe ? alvo!.preco - atual.preco : 0) : alvo!.preco;
    return (
      <form
        className="card mx-auto max-w-lg space-y-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void agir({ acao, plano: compra.plano, ...dados });
        }}
      >
        <h2 className="text-xl font-bold">{acao === "avulso" ? `Pacote com ${AVULSO.manuais} manuais` : `Plano ${alvo!.nome}`}</h2>
        <ul className="list-disc space-y-1 pl-5">
          {acao === "avulso" && (
            <>
              <li>{reais(AVULSO.preco)}, uma única vez. Não vira mensalidade.</li>
              <li>{AVULSO.manuais} manuais, que não vencem enquanto sua conta existir.</li>
            </>
          )}
          {acao === "assinar" && (
            <>
              <li>{reais(alvo!.preco)} por mês, com {alvo!.manuais} manuais por mês.</li>
              {conta.cancelada && conta.pagoAte && <li>Como seu período já está pago, a primeira cobrança vence em {dia(conta.pagoAte)}.</li>}
              <li>Renova todo mês até você cancelar.</li>
            </>
          )}
          {acao === "trocar" && sobe && (
            <>
              <li>Hoje você paga só a diferença: {reais(cobra)}.</li>
              <li>O novo limite, de {alvo!.manuais} manuais, vale assim que o pagamento cair.</li>
              <li>Depois, {reais(alvo!.preco)} por mês, renovando até você cancelar.</li>
            </>
          )}
          {acao === "trocar" && !sobe && (
            <>
              <li>Nada a pagar hoje. Você segue no {atual.nome} até {conta.pagoAte && dia(conta.pagoAte)}.</li>
              <li>Depois, {reais(alvo!.preco)} por mês, com {alvo!.manuais} manuais.</li>
            </>
          )}
          {acao !== "trocar" && <li>Você pode desistir em até 7 dias e receber tudo de volta.</li>}
          {acao !== "avulso" && <li>Cancele quando quiser, nesta página, sem multa.</li>}
        </ul>
        {!(acao === "trocar") && (
          <>
            <Field label="Nome completo ou razão social">
              <Input required minLength={3} maxLength={100} autoComplete="name" value={dados.nome} onChange={(e) => setDados({ ...dados, nome: e.target.value })} />
            </Field>
            <Field label="CPF ou CNPJ" hint="Usado para emitir a cobrança no Asaas.">
              <Input required maxLength={20} autoComplete="off" value={dados.documento} onChange={(e) => setDados({ ...dados, documento: e.target.value })} />
            </Field>
          </>
        )}
        {(acao !== "trocar" || sobe) && (
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" required className="mt-1 h-4 w-4" checked={dados.aceite} onChange={(e) => setDados({ ...dados, aceite: e.target.checked })} />
            <span>Li e aceito os <a className="underline" href="/termos" target="_blank">Termos de Uso</a>.</span>
          </label>
        )}
        {mensagens}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={ocupado}>
            {ocupado ? "Aguarde…" : cobra && !(acao === "assinar" && conta.cancelada) ? `Ir para o pagamento de ${reais(cobra)}` : "Confirmar"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => { setCompra(null); setErro(""); }}>Voltar</Button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-10">
      <div className="space-y-3">{mensagens}</div>

      <section>
        <p className="text-sm text-muted">{conta.email}</p>
        <h2 className="mt-1 text-2xl font-bold">Plano {atual.nome}</h2>
        <p className="mt-2 text-lg">
          <strong className="tabular-nums">{Math.max(conta.limite - conta.usados, 0)}</strong> de {conta.limite}{" "}
          {conta.limite === 1 ? "manual disponível" : "manuais disponíveis neste mês"}
          {conta.extras > 0 && <>, mais <strong className="tabular-nums">{conta.extras}</strong> do pacote avulso</>}.
        </p>
        {conta.pendente && !pago && (
          <p className="mt-2">Aguardando o pagamento do plano {plano(conta.pendente)?.nome}. Se já pagou, a liberação pode levar alguns minutos.</p>
        )}
        {assinante && !conta.atrasada && conta.pagoAte && <p className="mt-2 text-muted">Renova em {dia(conta.pagoAte)}.</p>}
        {conta.atrasada && <p className="mt-2 font-medium text-rose-700 dark:text-rose-300">Sua mensalidade está em atraso. Pague em até 5 dias após o vencimento para não perder o plano.</p>}
        {conta.cancelada && conta.pagoAte && <p className="mt-2">Assinatura cancelada. Você pode usar até {dia(conta.pagoAte)} e não será mais cobrado.</p>}
        {conta.proximo && <p className="mt-2">A partir da próxima mensalidade, seu plano será o {plano(conta.proximo)?.nome}.</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/manual-por-video" className="focus-ring inline-flex items-center rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600">Criar um manual</Link>
          {(conta.atrasada || (conta.pendente && !conta.cancelada)) && (
            <Button type="button" variant="outline" disabled={ocupado} onClick={() => agir({ acao: "pagar" })}>Pagar mensalidade</Button>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold">{assinante ? "Trocar de plano" : "Escolher um plano"}</h2>
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {PLANOS.filter((p) => p.preco > 0).map((p) => {
            const este = assinante && p.id === conta.plano;
            return (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <span>
                  <strong>{p.nome}</strong>
                  <span className="block text-sm text-muted">{p.manuais} manuais por mês, {reais(p.preco)} por mês</span>
                </span>
                {este && !conta.proximo ? (
                  <span className="text-sm font-semibold">Seu plano atual</span>
                ) : este ? (
                  <Button type="button" variant="outline" disabled={ocupado} onClick={() => agir({ acao: "trocar", plano: p.id })}>Continuar neste</Button>
                ) : conta.proximo === p.id ? (
                  <span className="text-sm font-semibold">Começa no próximo mês</span>
                ) : (
                  <Button type="button" variant="outline" disabled={ocupado || conta.atrasada} onClick={() => { setErro(""); setAviso(""); setCompra({ acao: assinante ? "trocar" : "assinar", plano: p.id }); }}>
                    {!assinante ? "Assinar" : p.preco > atual.preco ? "Aumentar" : "Diminuir"}
                  </Button>
                )}
              </li>
            );
          })}
          <li className="flex flex-wrap items-center justify-between gap-3 py-4">
            <span>
              <strong>Pacote avulso</strong>
              <span className="block text-sm text-muted">{AVULSO.manuais} manuais por {reais(AVULSO.preco)}, sem mensalidade</span>
            </span>
            <Button type="button" variant="outline" disabled={ocupado} onClick={() => { setErro(""); setAviso(""); setCompra({ acao: "avulso" }); }}>Comprar</Button>
          </li>
        </ul>
      </section>

      {conta.cobrancas.length > 0 && (
        <section>
          <h2 className="text-xl font-bold">Pagamentos</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border text-sm">
            {conta.cobrancas.map((c) => (
              <li key={c.id} className="grid grid-cols-[6rem_1fr_auto_5rem] items-center gap-3 py-3 tabular-nums">
                <span>{dia(c.data)}</span>
                <span>{TIPOS[c.tipo]}</span>
                <span>{reais(c.valor)}</span>
                <span className="text-right">{STATUS[c.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-bold">Cancelar ou sair</h2>
        {conta.podeDesistir && (
          <div>
            <Button
              type="button" variant="outline" disabled={ocupado}
              onClick={() => window.confirm("Desistir da assinatura? O plano termina agora e devolvemos o valor pago.") && agir({ acao: "desistir" })}
            >
              Desistir e receber o dinheiro de volta
            </Button>
            <p className="mt-1 text-sm text-muted">Vale por 7 dias depois da contratação. O plano termina na hora.</p>
          </div>
        )}
        {(assinante || (conta.pendente && !conta.cancelada)) && (
          <div>
            <Button
              type="button" variant="outline" disabled={ocupado}
              onClick={() => window.confirm("Cancelar a assinatura? Você não será mais cobrado.") && agir({ acao: "cancelar" })}
            >
              Cancelar assinatura
            </Button>
            <p className="mt-1 text-sm text-muted">Sem multa. O que já está pago continua valendo até o fim do período.</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="ghost" onClick={async () => { await (await auth(login)).auth.signOut({ scope: "local" }); setConta(null); }}>Sair da conta</Button>
          <Button type="button" variant="ghost" disabled={ocupado} className="text-rose-700 dark:text-rose-300" onClick={apagar}>Apagar minha conta no Lucavero</Button>
          <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex items-center rounded-full px-5 py-2.5 text-sm font-semibold hover:bg-surface-muted">Falar com a gente</a>
        </div>
        <p className="text-sm text-muted">
          O e-mail e a senha são os mesmos no Redadito, que é da mesma empresa. Apagar a conta aqui não mexe nele. Guardamos
          só o seu login e se o manual grátis já foi usado.
        </p>
      </section>
    </div>
  );
}
