import "server-only";
import type { User } from "@supabase/supabase-js";
import * as asaas from "./asaas";
import { rpc, type Cobranca, type Conta } from "./banco";
import { AVULSO, DIAS_ARREPENDIMENTO, plano, type ContaPublica, type PlanoId } from "./catalogo";

/** Erro com mensagem feita para o cliente ler. */
export class Aviso extends Error {}

export interface Resposta {
  mensagem?: string;
  /** página de pagamento do Asaas */
  pagar?: string | null;
}

const descricao = (p: { nome: string }) => `Lucavero: Filmou, virou manual, plano ${p.nome}`;
const lerConta = (id: string) => rpc<Conta>("manual_conta", { p_user: id });
const cobrancas = (id: string) => rpc<Cobranca[]>("manual_listar_cobrancas", { p_user: id });
const salvar = (id: string, p: Record<string, unknown>) => rpc("manual_salvar", { p_user: id, p });

const vigente = (c: Conta) => c.plano_atual !== "gratis";
const emDia = (c: Conta) => !!c.pago_ate && new Date(c.pago_ate) > new Date();
const dentroDosSeteDias = (c: Conta) =>
  !!c.contratada_em && Date.now() - new Date(c.contratada_em).getTime() < DIAS_ARREPENDIMENTO * 864e5;

export async function estado(u: User): Promise<ContaPublica> {
  const c = await lerConta(u.id);
  const lista = await cobrancas(u.id);
  const atual = plano(c.plano_atual)!;
  return {
    email: u.email || "",
    plano: atual.id,
    usados: atual.id === "gratis" ? c.gratis_usados : c.usados,
    limite: atual.manuais,
    extras: c.extras,
    cancelada: vigente(c) && c.status === "cancelada",
    atrasada: vigente(c) && c.status === "ativa" && !emDia(c),
    pagoAte: vigente(c) ? c.pago_ate : null,
    pendente: c.plano_pendente as PlanoId | null,
    proximo: c.proximo_plano as PlanoId | null,
    podeDesistir: vigente(c) && dentroDosSeteDias(c),
    cobrancas: lista
      .filter((b) => b.status !== "apagada")
      .slice(0, 24)
      .map((b) => ({ id: b.id, tipo: b.tipo, valor: Number(b.valor), status: b.status, data: b.paga_em || b.criada_em })),
  };
}

interface Pedido {
  acao: string;
  plano?: string;
  nome?: string;
  documento?: string;
  aceite?: boolean;
}

export async function executar(u: User, pedido: Pedido): Promise<Resposta> {
  const acoes: Record<string, (u: User, c: Conta, p: Pedido) => Promise<Resposta>> = {
    assinar, trocar, avulso, pagar, cancelar, desistir,
  };
  const acao = Object.hasOwn(acoes, pedido.acao) ? acoes[pedido.acao] : null;
  if (!acao) throw new Aviso("Pedido inválido.");

  await lerConta(u.id); // cria a conta no primeiro acesso
  if (!(await rpc<boolean>("manual_travar", { p_user: u.id }))) {
    throw new Aviso("Já estou cuidando do seu pedido anterior. Aguarde alguns segundos.");
  }
  try {
    return await acao(u, await lerConta(u.id), pedido);
  } finally {
    await salvar(u.id, { trava_ate: null }).catch(() => {});
  }
}

/** Confere os números verificadores de CPF e CNPJ (este último pode ter letras). */
export function documentoValido(doc: string): boolean {
  if (/^(.)\1+$/.test(doc)) return false;
  const digito = (base: string, pesos: number[]) => {
    const soma = pesos.reduce((n, p, i) => n + p * (base.charCodeAt(i) - 48), 0) % 11;
    return soma < 2 ? 0 : 11 - soma;
  };
  const serie = (n: number, max: number) => Array.from({ length: n }, (_, i) => ((n - 1 - i) % (max - 1)) + 2);
  if (/^\d{11}$/.test(doc)) {
    return digito(doc, serie(9, 99)) === +doc[9] && digito(doc, serie(10, 99)) === +doc[10];
  }
  if (/^[0-9A-Z]{12}\d{2}$/.test(doc)) {
    return digito(doc, serie(12, 9)) === +doc[12] && digito(doc, serie(13, 9)) === +doc[13];
  }
  return false;
}

async function garantirCliente(u: User, c: Conta, p: Pedido): Promise<string> {
  if (p.aceite !== true) throw new Aviso("Para contratar, é preciso aceitar os Termos de Uso.");
  let id = c.asaas_cliente;
  if (!id) {
    const nome = String(p.nome || "").trim().slice(0, 100);
    const documento = String(p.documento || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (nome.length < 3) throw new Aviso("Informe o nome completo ou a razão social.");
    if (!documentoValido(documento)) throw new Aviso("Confira o CPF ou CNPJ: os números não batem.");
    id = (await asaas.criarCliente({ name: nome, email: u.email!, cpfCnpj: documento, externalReference: `manual:${u.id}` })).id;
  }
  await salvar(u.id, { asaas_cliente: id, aceite_termos_em: new Date().toISOString() });
  return id;
}

async function assinar(u: User, c: Conta, p: Pedido): Promise<Resposta> {
  const novo = plano(p.plano);
  if (!novo?.preco) throw new Aviso("Escolha um plano pago.");
  if (vigente(c) && c.status === "ativa") throw new Aviso("Você já tem um plano. Use a opção de trocar de plano.");

  const cliente = await garantirCliente(u, c, p);
  // Uma assinatura antiga, nunca paga ou cancelada, não pode continuar cobrando.
  if (c.asaas_assinatura) await asaas.apagarAssinatura(c.asaas_assinatura);

  // Quem cancelou e volta antes do fim do período só paga quando ele acabar.
  const comeco = emDia(c) ? new Date(c.pago_ate!) : new Date();
  const s = await asaas.criarAssinatura({
    cliente, valor: novo.preco, vencimento: asaas.dataBR(comeco), descricao: descricao(novo), referencia: `manual:${u.id}`,
  });
  try {
    await salvar(u.id, { asaas_assinatura: s.id, plano_pendente: novo.id, proximo_plano: null, status: "ativa" });
  } catch (e) {
    await asaas.apagarAssinatura(s.id).catch(() => {});
    throw e;
  }
  if (emDia(c)) {
    return { mensagem: `Assinatura reativada. A próxima cobrança, de R$ ${novo.preco}, vence em ${comeco.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.` };
  }
  return { pagar: await asaas.faturaAberta(s.id) };
}

/** Um pedido de aumento que ficou sem pagar perde o efeito. */
async function apagarAumentoPendente(id: string) {
  for (const b of await cobrancas(id)) {
    if (b.tipo === "upgrade" && b.status === "pendente") {
      await asaas.apagarPagamento(b.id);
      await rpc("manual_apagar_cobranca", { p_id: b.id });
    }
  }
}

async function trocar(u: User, c: Conta, p: Pedido): Promise<Resposta> {
  const novo = plano(p.plano);
  if (!vigente(c) || c.status !== "ativa" || !c.asaas_assinatura) throw new Aviso("Você não tem uma assinatura ativa para trocar.");
  if (!novo?.preco) throw new Aviso("Para voltar ao plano grátis, cancele a assinatura.");
  if (!emDia(c)) throw new Aviso("Pague a mensalidade em aberto antes de trocar de plano.");
  const atual = plano(c.plano)!;

  await apagarAumentoPendente(u.id);

  if (novo.preco > atual.preco) {
    const pg = await asaas.criarPagamento({
      cliente: await garantirCliente(u, c, p), valor: novo.preco - atual.preco,
      descricao: `Lucavero: mudança do plano ${atual.nome} para ${novo.nome}`, referencia: `manual:${u.id}`,
    });
    await rpc("manual_criar_cobranca", { p_id: pg.id, p_user: u.id, p_tipo: "upgrade", p_plano: novo.id, p_valor: pg.value });
    return { pagar: pg.invoiceUrl };
  }

  await asaas.mudarAssinatura(c.asaas_assinatura, novo.preco, descricao(novo));
  await salvar(u.id, { proximo_plano: novo.id === atual.id ? null : novo.id });
  return {
    mensagem: novo.id === atual.id
      ? `Pronto. Você continua no plano ${atual.nome}.`
      : `Pronto. O plano ${novo.nome} começa na próxima mensalidade. Até lá, você segue no ${atual.nome}.`,
  };
}

async function avulso(u: User, c: Conta, p: Pedido): Promise<Resposta> {
  const pg = await asaas.criarPagamento({
    cliente: await garantirCliente(u, c, p), valor: AVULSO.preco,
    descricao: `Lucavero: pacote com ${AVULSO.manuais} manuais`, referencia: `manual:${u.id}`,
  });
  await rpc("manual_criar_cobranca", { p_id: pg.id, p_user: u.id, p_tipo: "avulso", p_plano: null, p_valor: pg.value });
  return { pagar: pg.invoiceUrl };
}

async function pagar(_u: User, c: Conta): Promise<Resposta> {
  const link = c.asaas_assinatura && c.status === "ativa" ? await asaas.faturaAberta(c.asaas_assinatura) : null;
  if (!link) throw new Aviso("Não há mensalidade em aberto.");
  return { pagar: link };
}

async function cancelar(u: User, c: Conta): Promise<Resposta> {
  if (!c.asaas_assinatura || c.status === "cancelada") throw new Aviso("Você não tem uma assinatura para cancelar.");
  await asaas.apagarAssinatura(c.asaas_assinatura);
  await apagarAumentoPendente(u.id);
  await salvar(u.id, { status: "cancelada", plano_pendente: null, proximo_plano: null });
  return {
    mensagem: emDia(c)
      ? "Assinatura cancelada. Você não será mais cobrado e pode usar o plano até o fim do período pago."
      : "Assinatura cancelada. Você não será mais cobrado.",
  };
}

/** Arrependimento em até 7 dias: encerra na hora e devolve tudo o que foi pago pelo plano. */
async function desistir(u: User, c: Conta): Promise<Resposta> {
  if (!vigente(c) || !dentroDosSeteDias(c)) throw new Aviso("O prazo de 7 dias para desistir já terminou. Você ainda pode cancelar.");
  if (c.asaas_assinatura && c.status === "ativa") {
    await asaas.apagarAssinatura(c.asaas_assinatura);
    await apagarAumentoPendente(u.id);
    await salvar(u.id, { status: "cancelada", plano_pendente: null, proximo_plano: null });
  }
  const desde = new Date(c.contratada_em!).getTime() - 60_000;
  let naMao = 0;
  for (const b of await cobrancas(u.id)) {
    if (b.tipo === "avulso" || b.status !== "paga" || new Date(b.paga_em!).getTime() < desde) continue;
    const pg = await asaas.lerPagamento(b.id);
    if (pg.status === "REFUNDED" || pg.status === "REFUND_IN_PROGRESS") {
      // já devolvido em uma tentativa anterior
    } else if (pg.billingType === "BOLETO") {
      naMao += Number(b.valor);
      console.error("DEVOLVER BOLETO MANUALMENTE:", { pagamento: b.id, valor: b.valor });
    } else {
      await asaas.estornar(b.id);
    }
    await rpc("manual_estornar", { p_id: b.id, p_avulso: AVULSO.manuais });
  }
  return {
    mensagem: naMao
      ? `Assinatura encerrada. Como você pagou por boleto, precisamos dos seus dados para devolver R$ ${naMao}. Fale com a gente pelo WhatsApp.`
      : "Assinatura encerrada e devolução pedida. Por Pix, o dinheiro volta para a conta que pagou; no cartão, pode levar até 10 dias úteis para aparecer na fatura.",
  };
}

/** Apaga só os dados deste site. O login continua, porque é o mesmo do Redadito e do Mundo Mundano. */
export async function apagarDados(u: User): Promise<void> {
  const c = await lerConta(u.id);
  if (c.asaas_assinatura && c.status === "ativa") await asaas.apagarAssinatura(c.asaas_assinatura);
  for (const b of await cobrancas(u.id)) {
    if (b.status === "pendente" && b.tipo !== "assinatura") await asaas.apagarPagamento(b.id);
  }
  await rpc("manual_apagar", { p_user: u.id });
}

/** Aviso de pagamento: confere no próprio Asaas antes de liberar qualquer coisa. */
export async function processarAviso(id: string, assinatura: string | null): Promise<string> {
  const nossa = await rpc<{ tipo: string; plano?: string; status: string; assinatura: string | null } | null>(
    "manual_cobranca", { p_id: id, p_assinatura: assinatura },
  );
  if (!nossa) return "de outro site";
  const pg = await asaas.lerPagamento(id);

  if (["CONFIRMED", "RECEIVED"].includes(pg.status)) {
    // Primeiro o preço novo no Asaas: se falhar, o Asaas avisa de novo e tudo se repete.
    if (nossa.tipo === "upgrade" && nossa.status === "pendente" && nossa.assinatura) {
      const p = plano(nossa.plano)!;
      await asaas.mudarAssinatura(nossa.assinatura, p.preco, descricao(p));
    }
    return rpc<string>("manual_pagar", {
      p_id: id, p_assinatura: pg.subscription || null, p_valor: pg.value, p_vencimento: pg.dueDate, p_avulso: AVULSO.manuais,
    });
  }
  if (["REFUNDED", "CHARGEBACK_REQUESTED", "CHARGEBACK_DISPUTE"].includes(pg.status)) {
    return rpc<string>("manual_estornar", { p_id: id, p_avulso: AVULSO.manuais });
  }
  return "sem mudança";
}
