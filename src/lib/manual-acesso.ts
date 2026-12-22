import "server-only";
import { NextResponse } from "next/server";
import { planosAtivos, rpc, usuario } from "@/lib/planos/banco";
import { clientKey, rateLimit } from "@/lib/ratelimit";

export interface Acesso {
  /** só fica vazio no computador de desenvolvimento, sem planos configurados */
  usuario?: string;
  geracao?: string;
}

/**
 * Cada manual tem custo de IA: só entra quem tem conta e cota.
 * Em produção, sem os planos configurados, a ferramenta fica fechada.
 */
export async function exigirAcesso(
  req: Request,
  rota: string,
  limite: number,
  etapa?: "audio" | "texto",
): Promise<NextResponse | Acesso> {
  const erro = (error: string, status: number) => NextResponse.json({ error }, { status });
  if (!rateLimit(`${rota}:${clientKey(req)}`, { limit: limite }).ok) {
    return erro("Muitos pedidos seguidos. Aguarde um minuto e tente de novo.", 429);
  }
  if (!planosAtivos()) {
    return process.env.NODE_ENV === "production" ? erro("As contratações abrem em breve.", 503) : {};
  }
  try {
    const u = await usuario(req);
    if (!u) return erro("Entre na sua conta para criar o manual.", 401);
    if (!etapa) return { usuario: u.id };
    const geracao = req.headers.get("x-geracao") || "";
    const pode =
      /^[0-9a-f-]{36}$/.test(geracao) &&
      (await rpc<boolean>("manual_usar", { p_user: u.id, p_geracao: geracao, p_etapa: etapa }));
    return pode ? { usuario: u.id, geracao } : erro("Este pedido expirou. Comece o manual de novo.", 409);
  } catch (e) {
    console.error("acesso:", e);
    return erro("Não consegui verificar sua conta agora. Tente de novo.", 502);
  }
}

/** Encerra a reserva: confirma o uso ou devolve o manual para a cota. */
export async function encerrar(acesso: Acesso, deuCerto: boolean): Promise<void> {
  if (!acesso.geracao) return;
  await rpc(deuCerto ? "manual_concluir" : "manual_devolver", { p_geracao: acesso.geracao }).catch((e) =>
    console.error("cota:", e),
  );
}
