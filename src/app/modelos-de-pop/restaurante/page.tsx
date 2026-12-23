import type { Metadata } from "next";
import Link from "next/link";
import { ConviteManual, LinkNorma, ListaModelos, Trilha } from "@/components/modelos/partes";
import { modelosDoRamo } from "@/lib/modelos-pop";

const TITULO = "POP para restaurante: os 4 obrigatórios, prontos para editar";
const DESCRICAO =
  "Veja quais POPs a Anvisa exige de restaurantes, lanchonetes e padarias, com modelos prontos para editar e baixar em Word ou PDF.";

export const metadata: Metadata = {
  title: { absolute: `${TITULO} | Lucavero` },
  description: DESCRICAO,
  alternates: { canonical: "/modelos-de-pop/restaurante" },
  openGraph: { title: TITULO, description: DESCRICAO, url: "/modelos-de-pop/restaurante", type: "article" },
};

const OBRIGATORIOS = ["limpeza-da-cozinha", "controle-de-pragas", "limpeza-da-caixa-dagua", "higiene-e-saude-dos-manipuladores"];

const MANUAL = [
  "Condições de higiene do prédio",
  "Manutenção e limpeza de instalações, equipamentos e utensílios",
  "Controle da água",
  "Controle de pragas",
  "Treinamento, higiene e saúde da equipe",
  "Destino do lixo",
  "Controle de qualidade do alimento preparado",
];

export default function Pagina() {
  const modelos = modelosDoRamo("restaurante");
  const exigidos = OBRIGATORIOS.map((s) => modelos.find((m) => m.slug === s)!);
  return (
    <div className="container-page py-8 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <Trilha
          itens={[
            { nome: "Modelos de POP", href: "/modelos-de-pop" },
            { nome: "Restaurante", href: "/modelos-de-pop/restaurante" },
          ]}
        />
        <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-5xl">POP para restaurante</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          Restaurantes, lanchonetes, padarias e cozinhas que preparam comida para vender precisam de quatro POPs. Todos estão aqui,
          prontos para editar.
        </p>

        <section className="mt-10">
          <h2 className="mb-4 text-2xl font-bold tracking-tight">Os quatro obrigatórios</h2>
          <ListaModelos modelos={exigidos} />
          <p className="mt-4 max-w-3xl text-foreground/85">
            A lista está no item 4.11.4 da <LinkNorma>RDC 216/2004 da Anvisa</LinkNorma>. Estados e cidades podem pedir outros.
            Confira com a vigilância sanitária local.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-bold tracking-tight">Outros que ajudam na cozinha</h2>
          <ListaModelos modelos={modelos.filter((m) => !OBRIGATORIOS.includes(m.slug))} />
        </section>

        <section className="mt-12 max-w-3xl">
          <h2 className="text-2xl font-bold tracking-tight">O que a fiscalização olha no POP</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-foreground/85">
            <li>A sequência do que é feito, a frequência e o nome ou cargo do responsável.</li>
            <li>Aprovação, data e assinatura do responsável pelo estabelecimento.</li>
            <li>Nos de limpeza: a superfície, o método, o princípio ativo e a concentração do produto, e o tempo de ação.</li>
            <li>O documento acessível à equipe. Não adianta ficar só com o contador.</li>
            <li>Registros guardados por pelo menos 30 dias, contados da data de preparo dos alimentos.</li>
          </ul>
        </section>

        <section className="mt-12 max-w-3xl">
          <h2 className="text-2xl font-bold tracking-tight">E o manual de boas práticas?</h2>
          <p className="mt-3 leading-relaxed text-foreground/85">
            Ele também é obrigatório e acompanha os POPs. Enquanto cada POP explica uma tarefa, o manual descreve como o
            estabelecimento funciona. No mínimo, ele fala de:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-foreground/85">
            {MANUAL.map((i) => <li key={i}>{i}</li>)}
          </ul>
        </section>

        <ConviteManual />

        <p className="mt-10">
          <Link href="/modelos-de-pop" className="font-semibold text-brand underline underline-offset-4">Ver modelos para outros ramos</Link>
        </p>
      </div>
    </div>
  );
}
