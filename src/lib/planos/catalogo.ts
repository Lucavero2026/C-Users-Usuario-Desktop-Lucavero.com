/** Planos do "Filmou, virou manual": único lugar com preços e cotas. */
export type PlanoId = "gratis" | "essencial" | "equipe" | "rede";

export interface Plano {
  id: PlanoId;
  nome: string;
  preco: number;
  manuais: number;
  para: string;
}

export const PLANOS: Plano[] = [
  { id: "gratis", nome: "Grátis", preco: 0, manuais: 1, para: "Para conhecer" },
  { id: "essencial", nome: "Essencial", preco: 29, manuais: 10, para: "Para um pequeno negócio" },
  { id: "equipe", nome: "Equipe", preco: 59, manuais: 30, para: "Para quem treina gente todo mês" },
  { id: "rede", nome: "Rede", preco: 129, manuais: 70, para: "Para várias unidades" },
];

export const AVULSO = { preco: 19, manuais: 5 };
export const DIAS_ARREPENDIMENTO = 7;

export const plano = (id: string | null | undefined) => PLANOS.find((p) => p.id === id);
export const LIMITES_PLANO = Object.fromEntries(PLANOS.map((p) => [p.id, p.manuais]));
export const reais = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: v % 1 ? 2 : 0 });

/** O que a tela da conta recebe do servidor. */
export interface ContaPublica {
  email: string;
  plano: PlanoId;
  usados: number;
  limite: number;
  extras: number;
  cancelada: boolean;
  atrasada: boolean;
  pagoAte: string | null;
  pendente: PlanoId | null;
  proximo: PlanoId | null;
  podeDesistir: boolean;
  cobrancas: { id: string; tipo: string; valor: number; status: string; data: string }[];
}
