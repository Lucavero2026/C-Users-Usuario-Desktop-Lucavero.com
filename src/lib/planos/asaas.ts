import "server-only";

const base = () =>
  process.env.ASAAS_URL ||
  (process.env.ASAAS_ENV === "production" ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3");

export class ErroAsaas extends Error {
  constructor(
    mensagem: string,
    readonly status: number,
  ) {
    super(mensagem);
  }
}

async function chamar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const res = await fetch(base() + caminho, {
    method: metodo,
    headers: {
      "content-type": "application/json",
      "user-agent": "Lucavero/1.0",
      access_token: process.env.ASAAS_API_KEY!,
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });
  const dados = await res.json().catch(() => ({}));
  if (!res.ok) throw new ErroAsaas(dados?.errors?.[0]?.description || `Asaas HTTP ${res.status}`, res.status);
  return dados as T;
}

export interface Pagamento {
  id: string;
  status: string;
  value: number;
  dueDate: string;
  billingType: string;
  subscription?: string | null;
  invoiceUrl?: string;
}

/** Data no fuso de Brasília, no formato que o Asaas espera. */
export const dataBR = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export const criarCliente = (dados: { name: string; email: string; cpfCnpj: string; externalReference: string }) =>
  chamar<{ id: string }>("POST", "/customers", dados);

export const criarAssinatura = (d: { cliente: string; valor: number; vencimento: string; descricao: string; referencia: string }) =>
  chamar<{ id: string }>("POST", "/subscriptions", {
    customer: d.cliente,
    billingType: "UNDEFINED", // o cliente escolhe Pix, boleto ou cartão
    value: d.valor,
    nextDueDate: d.vencimento,
    cycle: "MONTHLY",
    description: d.descricao,
    externalReference: d.referencia,
  });

/** Muda o preço das próximas mensalidades, inclusive das que já foram emitidas e não pagas. */
export const mudarAssinatura = (id: string, valor: number, descricao: string) =>
  chamar("PUT", `/subscriptions/${id}`, { value: valor, description: descricao, updatePendingPayments: true });

/** Também apaga as cobranças em aberto. Se já não existir, considera feito. */
export async function apagarAssinatura(id: string): Promise<void> {
  try {
    await chamar("DELETE", `/subscriptions/${id}`);
  } catch (e) {
    if (!(e instanceof ErroAsaas && e.status === 404)) throw e;
  }
}

export const criarPagamento = (d: { cliente: string; valor: number; descricao: string; referencia: string }) =>
  chamar<Pagamento>("POST", "/payments", {
    customer: d.cliente,
    billingType: "UNDEFINED",
    value: d.valor,
    dueDate: dataBR(),
    description: d.descricao,
    externalReference: d.referencia,
  });

export const lerPagamento = (id: string) => chamar<Pagamento>("GET", `/payments/${encodeURIComponent(id)}`);
export const estornar = (id: string) =>
  chamar("POST", `/payments/${id}/refund`, { description: "Direito de arrependimento (7 dias)" });

export async function apagarPagamento(id: string): Promise<void> {
  try {
    await chamar("DELETE", `/payments/${id}`);
  } catch (e) {
    if (!(e instanceof ErroAsaas && e.status === 404)) throw e;
  }
}

/** Link da mensalidade que está em aberto, se houver. */
export async function faturaAberta(assinatura: string): Promise<string | null> {
  const { data } = await chamar<{ data: Pagamento[] }>("GET", `/payments?subscription=${assinatura}&limit=20`);
  const abertas = data.filter((p) => p.status === "PENDING" || p.status === "OVERDUE");
  abertas.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return abertas[0]?.invoiceUrl ?? null;
}
