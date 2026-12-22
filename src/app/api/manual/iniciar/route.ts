import { NextResponse } from "next/server";
import { exigirAcesso } from "@/lib/manual-acesso";
import { rpc } from "@/lib/planos/banco";
import { LIMITES_PLANO } from "@/lib/planos/catalogo";

export const runtime = "nodejs";

/** Separa um manual da cota antes de começar. */
export async function POST(req: Request) {
  const acesso = await exigirAcesso(req, "manual-iniciar", 10);
  if (acesso instanceof NextResponse) return acesso;
  if (!acesso.usuario) return NextResponse.json({ geracao: "", marca: false });
  try {
    const r = await rpc<{ id?: string; marca?: boolean; erro?: string; plano?: string }>("manual_reservar", {
      p_user: acesso.usuario, p_limites: LIMITES_PLANO,
    });
    if (r.erro === "dia") {
      return NextResponse.json({ error: "Você chegou ao limite de tentativas de hoje. Volte amanhã." }, { status: 429 });
    }
    if (r.erro) {
      return NextResponse.json(
        {
          error: r.plano === "gratis"
            ? "Você já usou o manual grátis. Escolha um plano ou um pacote avulso para fazer mais."
            : "Você usou todos os manuais deste mês. Mude de plano ou compre um pacote avulso.",
          planos: true,
        },
        { status: 402 },
      );
    }
    return NextResponse.json({ geracao: r.id, marca: r.marca });
  } catch (e) {
    console.error("manual/iniciar erro:", e);
    return NextResponse.json({ error: "Não consegui verificar sua conta agora. Tente de novo." }, { status: 502 });
  }
}
