import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { planosAtivos } from "@/lib/planos/banco";
import { processarAviso } from "@/lib/planos/conta";

export const runtime = "nodejs";
export const maxDuration = 60;

const hash = (s: string) => createHash("sha256").update(s).digest();

export async function POST(req: Request) {
  if (!planosAtivos()) return NextResponse.json({ error: "inativo" }, { status: 503 });
  const token = req.headers.get("asaas-access-token") || "";
  if (!timingSafeEqual(hash(token), hash(process.env.ASAAS_WEBHOOK_TOKEN!))) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  const aviso = await req.json().catch(() => null);
  const id = aviso?.payment?.id;
  if (typeof id !== "string") return NextResponse.json({ resultado: "ignorado" });
  try {
    const resultado = await processarAviso(id, aviso.payment.subscription || null);
    return NextResponse.json({ resultado });
  } catch (e) {
    // Resposta de erro faz o Asaas tentar de novo mais tarde.
    console.error("asaas webhook erro:", e);
    return NextResponse.json({ error: "falha" }, { status: 500 });
  }
}
