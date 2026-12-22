import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

/** Cadastro e cobrança só aparecem quando tudo está configurado e PLANOS_ATIVOS=1. */
export function planosAtivos(): boolean {
  return (
    process.env.PLANOS_ATIVOS === "1" &&
    !!process.env.SUPABASE_URL &&
    !!process.env.SUPABASE_ANON_KEY &&
    !!process.env.SUPABASE_SERVICE_ROLE_KEY &&
    !!process.env.ASAAS_API_KEY &&
    !!process.env.ASAAS_WEBHOOK_TOKEN
  );
}

/** Dados públicos de login, entregues ao navegador pela página. */
export interface Login {
  url: string;
  chave: string;
}
export const login = (): Login | null =>
  planosAtivos() ? { url: process.env.SUPABASE_URL!, chave: process.env.SUPABASE_ANON_KEY! } : null;

let cliente: SupabaseClient | null = null;
export function banco(): SupabaseClient {
  cliente ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cliente;
}

export async function rpc<T>(funcao: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await banco().rpc(funcao, args);
  if (error) throw new Error(`${funcao}: ${error.message}`);
  return data as T;
}

export async function usuario(req: Request): Promise<User | null> {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await banco().auth.getUser(token);
  return data.user ?? null;
}

export interface Conta {
  user_id: string;
  plano: string;
  plano_atual: string;
  status: "ativa" | "cancelada";
  usados: number;
  gratis_usados: number;
  extras: number;
  pago_ate: string | null;
  contratada_em: string | null;
  plano_pendente: string | null;
  proximo_plano: string | null;
  asaas_cliente: string | null;
  asaas_assinatura: string | null;
}

export interface Cobranca {
  id: string;
  user_id: string;
  tipo: "assinatura" | "upgrade" | "avulso";
  plano: string | null;
  valor: number;
  status: "pendente" | "paga" | "estornada" | "apagada";
  criada_em: string;
  paga_em: string | null;
}
