import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/ratelimit";

/**
 * Cada manual tem custo de IA, então a versão de teste só abre com código.
 * MANUAL_CODIGOS aceita vários, separados por vírgula (um por empresa convidada).
 * Em produção, sem códigos configurados, a ferramenta fica fechada.
 */
export function exigirAcesso(req: Request, rota: string, limite: number): NextResponse | null {
  if (!rateLimit(`${rota}:${clientKey(req)}`, { limit: limite }).ok) {
    return NextResponse.json(
      { error: "Muitos pedidos seguidos. Aguarde um minuto e tente de novo." },
      { status: 429 },
    );
  }
  const codigos = (process.env.MANUAL_CODIGOS || "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  if (codigos.length === 0) {
    if (process.env.NODE_ENV !== "production") return null;
    return NextResponse.json(
      { error: "A versão de teste ainda não foi aberta." },
      { status: 503 },
    );
  }
  const hash = (s: string) => createHash("sha256").update(s).digest();
  const enviado = hash(lerCodigo(req).trim().toLowerCase());
  if (codigos.some((c) => timingSafeEqual(hash(c), enviado))) return null;
  return NextResponse.json(
    { error: "Código de teste inválido. Confira o código que você recebeu." },
    { status: 401 },
  );
}

/** O código vem codificado porque cabeçalhos HTTP não aceitam acentos. */
function lerCodigo(req: Request): string {
  try {
    return decodeURIComponent(req.headers.get("x-codigo") || "");
  } catch {
    return "";
  }
}
