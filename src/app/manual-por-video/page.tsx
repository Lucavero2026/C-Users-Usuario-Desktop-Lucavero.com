import type { Metadata } from "next";
import { ManualPorVideo } from "@/components/manual/ManualPorVideo";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Filmou, virou manual: crie um POP a partir de um vídeo",
  description:
    "Filme a tarefa no celular explicando em voz alta e receba o passo a passo escrito, com fotos, pronto para imprimir.",
  alternates: { canonical: "/manual-por-video" },
  // Versão de teste, só para convidados: fora do Google até o lançamento.
  robots: { index: false, follow: true },
};

// Lê a configuração de códigos a cada acesso, sem precisar publicar de novo.
export const dynamic = "force-dynamic";

const PEDIR_CODIGO = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent("Olá! Quero testar o Filmou, virou manual na minha empresa.")}`;

const DICAS = [
  ["Explique enquanto faz", "Diga o que está fazendo, com medidas e tempos: “duas colheres”, “espera cinco minutos”."],
  ["Mostre as mãos", "Aproxime a câmera da ação. As fotos do manual saem daí."],
  ["Uma tarefa por vídeo", "Um vídeo para abrir a loja, outro para limpar a máquina."],
];

export default function Pagina() {
  const pedeCodigo = process.env.NODE_ENV === "production" || !!process.env.MANUAL_CODIGOS;
  return (
    <div className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 print:hidden">
          <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-5xl">Filmou, virou manual</h1>
          <p className="mt-3 max-w-xl text-lg text-muted">
            Filme a tarefa explicando em voz alta. Você recebe o passo a passo escrito, com fotos, para corrigir e imprimir.
          </p>
          {pedeCodigo && (
            <p className="mt-4">
              Em teste com empresas convidadas. Não tem código?{" "}
              <a href={PEDIR_CODIGO} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline underline-offset-4">
                Peça pelo WhatsApp
              </a>
            </p>
          )}
        </div>
        <ManualPorVideo pedeCodigo={pedeCodigo} />
        <section className="mt-12 print:hidden">
          <h2 className="text-xl font-bold">Como gravar um bom vídeo</h2>
          <dl className="mt-4 grid gap-6 sm:grid-cols-3">
            {DICAS.map(([t, d]) => (
              <div key={t}>
                <dt className="font-semibold">{t}</dt>
                <dd className="mt-1 text-muted">{d}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
