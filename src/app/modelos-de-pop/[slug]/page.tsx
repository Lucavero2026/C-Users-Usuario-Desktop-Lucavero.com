import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ModeloEditavel } from "@/components/modelos/ModeloEditavel";
import { ConviteManual, LinkNorma, ListaModelos, Trilha } from "@/components/modelos/partes";
import { getModelo, MODELOS, modelosDoRamo } from "@/lib/modelos-pop";

export const dynamicParams = false;
export const generateStaticParams = () => MODELOS.map(({ slug }) => ({ slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = getModelo((await params).slug);
  if (!m) return {};
  const description = `${m.resumo} Edite na tela, baixe em Word ou salve em PDF. Grátis e sem cadastro.`;
  const url = `/modelos-de-pop/${m.slug}`;
  return {
    title: { absolute: `${m.seo} | Lucavero` },
    description,
    alternates: { canonical: url },
    openGraph: { title: m.seo, description, url, type: "article" },
  };
}

export default async function Pagina({ params }: Props) {
  const m = getModelo((await params).slug);
  if (!m) notFound();
  const alimentos = m.ramo === "restaurante";
  const outros = (m.ramo === "branco" ? MODELOS : modelosDoRamo(m.ramo)).filter((o) => o.slug !== m.slug);
  const lista = outros.length > 1 ? outros.slice(0, 6) : MODELOS.filter((o) => o.slug !== m.slug).slice(-6);

  return (
    <div className="container-page py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Trilha
          itens={[
            { nome: "Modelos de POP", href: "/modelos-de-pop" },
            ...(alimentos ? [{ nome: "Restaurante", href: "/modelos-de-pop/restaurante" }] : []),
            { nome: m.nome, href: `/modelos-de-pop/${m.slug}` },
          ]}
        />
        <div className="mb-8 print:hidden">
          <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
            {m.ramo === "branco" ? "Modelo de POP em branco" : `Modelo de POP: ${m.nome.toLowerCase()}`}
          </h1>
          <p className="mt-3 text-lg text-muted">
            {m.resumo} Edite aqui mesmo, sem cadastro.
          </p>
        </div>

        <ModeloEditavel key={m.slug} modelo={m} />

        <section className="mt-10 print:hidden">
          <h2 className="text-xl font-bold">Antes de usar</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-foreground/85">
            {m.ajustes.map((a) => <li key={a}>{a}</li>)}
            {m.ramo !== "branco" && <li>Onde houver ____, escreva a informação do seu local.</li>}
          </ul>
          {alimentos && (
            <p className="mt-4 text-muted">
              O modelo segue a <LinkNorma>RDC 216/2004 da Anvisa</LinkNorma>, que vale para serviços de alimentação. Estados e
              cidades podem exigir mais. Confira com a vigilância sanitária local.
            </p>
          )}
          {m.ramo === "salao" && (
            <p className="mt-4 text-muted">As regras para salões mudam de cidade para cidade. Confira com a vigilância sanitária local.</p>
          )}
        </section>

        <ConviteManual />

        <section className="mt-12 print:hidden">
          <h2 className="mb-4 text-xl font-bold">Outros modelos</h2>
          <ListaModelos modelos={lista} />
          <p className="mt-4">
            <Link href="/modelos-de-pop" className="font-semibold text-brand underline underline-offset-4">Ver todos os modelos</Link>
          </p>
        </section>
      </div>
    </div>
  );
}
