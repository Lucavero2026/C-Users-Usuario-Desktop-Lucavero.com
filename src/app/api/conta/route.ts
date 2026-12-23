import { NextResponse } from "next/server";
import { planosAtivos, usuario } from "@/lib/planos/banco";
import { apagarDados, Aviso, estado, executar } from "@/lib/planos/conta";
import { ErroAsaas } from "@/lib/planos/asaas";
import { clientKey, rateLimit } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const erro = (error: string, status: number) => NextResponse.json({ error }, { status });

async function comUsuario(req: Request, fazer: (u: NonNullable<Awaited<ReturnType<typeof usuario>>>) => Promise<unknown>) {
  if (!planosAtivos()) return erro("Os planos ainda não foram abertos.", 503);
  if (!rateLimit(`conta:${clientKey(req)}`, { limit: 40 }).ok) return erro("Muitos pedidos seguidos. Aguarde um minuto.", 429);
  try {
    const u = await usuario(req);
    if (!u) return erro("Entre na sua conta para continuar.", 401);
    return NextResponse.json(await fazer(u));
  } catch (e) {
    if (e instanceof Aviso) return erro(e.message, 400);
    console.error("conta erro:", e);
    if (e instanceof ErroAsaas && e.status === 400) return erro(e.message, 400);
    return erro("Não consegui concluir agora. Nada foi cobrado a mais. Tente de novo em instantes.", 502);
  }
}

export const GET = (req: Request) => comUsuario(req, estado);

export const POST = (req: Request) =>
  comUsuario(req, async (u) => {
    const pedido = await req.json().catch(() => null);
    if (!pedido || typeof pedido !== "object") throw new Aviso("Pedido inválido.");
    return executar(u, pedido);
  });

export const DELETE = (req: Request) =>
  comUsuario(req, async (u) => {
    await apagarDados(u);
    return { ok: true };
  });
