import Link from "next/link";
import { ArrowRight } from "lucide-react";

const EXEMPLO = [
  ["Desligue e desmonte", "Tire a máquina da tomada e solte o porta-filtro."],
  ["Lave as peças", "Use água morna e esponja macia."],
  ["Seque antes de montar", "Passe um pano limpo em cada peça."],
];

const ETAPAS = [
  ["Filme", "Grave a tarefa no celular, explicando em voz alta."],
  ["Confira", "Corrija o texto e troque as fotos, se precisar."],
  ["Imprima", "Salve em PDF e deixe na parede ou mande no WhatsApp."],
];

/** Serviço principal do site: primeira e segunda dobras da home. */
export function DestaqueManual() {
  return (
    <>
      <section className="home-glow">
        <div className="container-page grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-20">
          <div>
            <h1 className="text-balance text-4xl font-extrabold tracking-tight text-foreground sm:text-6xl">
              Filmou, virou manual
            </h1>
            <p className="mt-5 max-w-lg text-pretty text-lg text-muted">
              Grave alguém fazendo a tarefa e explicando. Você recebe o passo a passo
              escrito, com fotos, pronto para treinar quem chega.
            </p>
            <Link
              href="/manual-por-video"
              className="focus-ring mt-8 inline-flex items-center gap-2 rounded-full bg-brand px-7 py-3.5 text-base font-semibold text-white transition-colors hover:bg-brand-600"
            >
              Criar meu manual <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
            <p className="mt-4 text-sm text-muted">
              Para restaurantes, clínicas, laboratórios, oficinas e equipes de limpeza.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-6 text-slate-900 shadow-xl shadow-slate-900/10 sm:p-8">
            <p className="text-sm text-slate-600">Exemplo de manual</p>
            <p className="mt-1 text-2xl font-extrabold leading-tight">Limpeza da máquina de café</p>
            <ol className="mt-5">
              {EXEMPLO.map(([titulo, texto], i) => (
                <li key={titulo} className="flex gap-4 border-t border-slate-200 py-4 last:pb-0">
                  <span className="text-2xl font-extrabold tabular-nums text-indigo-700">{i + 1}</span>
                  <span>
                    <span className="block font-bold">{titulo}</span>
                    <span className="text-slate-600">{texto}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-surface-muted">
        <div className="container-page py-12">
          <h2 className="text-2xl font-bold tracking-tight">Do celular para a parede</h2>
          <ol className="mt-6 grid gap-8 sm:grid-cols-3">
            {ETAPAS.map(([titulo, texto]) => (
              <li key={titulo}>
                <h3 className="text-lg font-bold">{titulo}</h3>
                <p className="mt-1 text-muted">{texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
