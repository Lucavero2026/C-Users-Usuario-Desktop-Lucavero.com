import { NextResponse } from "next/server";
import { LIMITES, type Trecho } from "@/lib/manual";
import { encerrar, exigirAcesso } from "@/lib/manual-acesso";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Recebe um pedaço de áudio WAV e devolve os trechos falados, com o tempo de cada um. */
export async function POST(req: Request) {
  const acesso = await exigirAcesso(req, "manual-audio", 20, "audio");
  if (acesso instanceof NextResponse) return acesso;

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ error: "A transcrição ainda não está ativada." }, { status: 503 });
  }

  const audio = await req.arrayBuffer();
  if (audio.byteLength < 1000 || audio.byteLength > LIMITES.bytesAudio) {
    return NextResponse.json({ error: "Áudio vazio ou grande demais." }, { status: 400 });
  }

  const form = new FormData();
  form.append("file", new Blob([audio], { type: "audio/wav" }), "audio.wav");
  form.append("model", process.env.WHISPER_MODEL || "whisper-1");
  form.append("language", "pt");
  form.append("response_format", "verbose_json");

  try {
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: form,
      signal: AbortSignal.timeout(100_000),
    });
    if (!res.ok) throw new Error(`transcrição HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = (await res.json()) as {
      segments?: { start: number; end: number; text: string; no_speech_prob?: number }[];
    };
    const trechos: Trecho[] = (data.segments ?? [])
      // Em silêncio o Whisper inventa frases; esses trechos vêm com chance alta de "sem fala".
      .filter((s) => s.text.trim() && (s.no_speech_prob ?? 0) < 0.8)
      .map((s) => ({ inicio: s.start, fim: s.end, texto: s.text.trim() }));
    return NextResponse.json({ trechos });
  } catch (e) {
    console.error("manual/transcrever erro:", e);
    await encerrar(acesso, false);
    return NextResponse.json(
      { error: "Não consegui ouvir o áudio agora. Tente novamente em instantes." },
      { status: 502 },
    );
  }
}
