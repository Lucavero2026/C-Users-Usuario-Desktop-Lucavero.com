import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import type { ModeloPop } from "@/lib/modelos-pop";
import { SITE } from "@/lib/site";

const BASE = "/modelos-de-pop";

/** Caminho no topo da página, também em dados para o Google. */
export function Trilha({ itens }: { itens: { nome: string; href: string }[] }) {
  const todos = [{ nome: "Início", href: "/" }, ...itens];
  return (
    <nav aria-label="Você está em" className="mb-6 text-sm text-muted print:hidden">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: todos.map((i, n) => ({
            "@type": "ListItem",
            position: n + 1,
            name: i.nome,
            item: `${SITE.url}${i.href === "/" ? "" : i.href}`,
          })),
        }}
      />
      <ol className="flex flex-wrap items-center gap-1">
        {todos.map((i, n) => (
          <li key={i.href} className="flex items-center gap-1">
            {n > 0 && <ChevronRight className="h-4 w-4" aria-hidden />}
            {n < todos.length - 1 ? (
              <Link href={i.href} className="hover:text-brand">{i.nome}</Link>
            ) : (
              <span aria-current="page">{i.nome}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function ListaModelos({ modelos }: { modelos: ModeloPop[] }) {
  return (
    <ul className="grid gap-x-10 sm:grid-cols-2">
      {modelos.map((m) => (
        <li key={m.slug} className="border-t border-border">
          <Link href={`${BASE}/${m.slug}`} className="focus-ring group block py-4">
            <span className="font-semibold group-hover:text-brand">{m.nome}</span>
            <span className="mt-0.5 block text-muted">{m.resumo}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Convite para o serviço pago, igual em todas as páginas de modelo. */
export function ConviteManual() {
  return (
    <section className="mt-12 rounded-2xl bg-brand-soft p-6 sm:p-8 print:hidden">
      <h2 className="text-2xl font-bold tracking-tight">Prefere mostrar em vez de escrever?</h2>
      <p className="mt-2 max-w-xl text-foreground/80">
        Filme a tarefa no celular, explicando em voz alta. O passo a passo sai escrito, com as fotos do seu local. O primeiro é grátis.
      </p>
      <Link
        href="/manual-por-video"
        className="focus-ring mt-5 inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-600"
      >
        Criar meu manual com vídeo <ArrowRight className="h-5 w-5" aria-hidden />
      </Link>
    </section>
  );
}

export function LinkNorma({ children }: { children: React.ReactNode }) {
  return (
    <a
      href="https://bvsms.saude.gov.br/bvs/saudelegis/anvisa/2004/res0216_15_09_2004.html"
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-brand underline underline-offset-4"
    >
      {children}
    </a>
  );
}
