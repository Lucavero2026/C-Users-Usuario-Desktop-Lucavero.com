import type { Metadata } from "next";
import Link from "next/link";
import { ConviteManual, LinkNorma, ListaModelos, Trilha } from "@/components/modelos/partes";
import { modelosDoRamo, RAMOS } from "@/lib/modelos-pop";

const TITULO = "Modelo de POP pronto para editar, em Word ou PDF";
const DESCRICAO =
  "Modelos de procedimento operacional padrão para cozinha, limpeza, salão e loja. Edite na tela, baixe em Word ou salve em PDF. Grátis e sem cadastro.";

export const metadata: Metadata = {
  title: { absolute: `${TITULO} | Lucavero` },
  description: DESCRICAO,
  alternates: { canonical: "/modelos-de-pop" },
  openGraph: { title: TITULO, description: DESCRICAO, url: "/modelos-de-pop", type: "website" },
};

const PARTES = [
  ["Título e objetivo", "Qual é a tarefa e por que ela existe, em uma frase."],
  ["Quem faz e quando", "O cargo responsável e a frequência: todo dia, a cada uso, a cada seis meses."],
  ["Materiais", "Produtos, ferramentas e equipamentos de proteção, com marca e medida."],
  ["Cuidados", "O que pode machucar alguém, estragar o equipamento ou contaminar o produto."],
  ["Passo a passo", "Uma ação por passo, na ordem em que acontece."],
  ["Conferência", "O que olhar para saber que ficou certo."],
  ["Assinatura e data", "Quem escreveu, quem aprovou e a versão que está valendo."],
];

const COMO = [
  ["Escolha uma tarefa só", "“Limpar a chapa” é uma tarefa. “Cuidar da cozinha” são várias."],
  ["Acompanhe quem faz bem", "Anote cada ação na hora, com medidas e tempos. De memória, sempre falta um passo."],
  ["Escreva começando por verbos", "Desligue, separe, aplique, espere. Frases curtas, com as palavras que a equipe usa."],
  ["Teste com quem nunca fez", "Entregue o texto e observe sem ajudar. Onde a pessoa parar, falta explicação."],
  ["Deixe à mão e revise", "Coloque perto de onde a tarefa acontece. Mudou o produto ou o equipamento, mude o POP e a data."],
];

export default function Pagina() {
  return (
    <div className="container-page py-8 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <Trilha itens={[{ nome: "Modelos de POP", href: "/modelos-de-pop" }]} />
        <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-5xl">Modelos de POP prontos para editar</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          Escolha a tarefa, troque o que precisar na própria tela e baixe em Word ou PDF. É grátis e não pede cadastro.
        </p>
        <Link
          href="/modelos-de-pop/em-branco"
          className="focus-ring mt-6 inline-flex rounded-full border border-border bg-surface px-6 py-3 font-semibold hover:border-brand hover:text-brand"
        >
          Começar com um modelo em branco
        </Link>

        {RAMOS.map((r) => (
          <section key={r.id} className="mt-12">
            <h2 className="mb-4 text-2xl font-bold tracking-tight">{r.nome}</h2>
            <ListaModelos modelos={modelosDoRamo(r.id)} />
            {r.id === "restaurante" && (
              <p className="mt-2">
                <Link href="/modelos-de-pop/restaurante" className="font-semibold text-brand underline underline-offset-4">
                  Quais POPs um restaurante é obrigado a ter
                </Link>
              </p>
            )}
          </section>
        ))}

        <ConviteManual />

        <div className="mt-14 max-w-3xl">
          <section>
            <h2 className="text-2xl font-bold tracking-tight">O que é um procedimento operacional padrão</h2>
            <p className="mt-3 leading-relaxed text-foreground/85">
              POP é a sigla de procedimento operacional padrão. É um documento curto que explica como fazer uma tarefa, sempre do
              mesmo jeito, para que o resultado não dependa de quem está trabalhando no dia. Ele serve para treinar quem chega,
              tirar dúvidas de quem já trabalha e mostrar à fiscalização como a empresa faz.
            </p>
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-bold tracking-tight">O que um POP precisa ter</h2>
            <dl className="mt-4">
              {PARTES.map(([t, d]) => (
                <div key={t} className="grid gap-1 border-t border-border py-3 sm:grid-cols-[12rem_1fr] sm:gap-6">
                  <dt className="font-semibold">{t}</dt>
                  <dd className="text-foreground/85">{d}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-bold tracking-tight">Como fazer um POP</h2>
            <ol className="mt-4 space-y-4">
              {COMO.map(([t, d], n) => (
                <li key={t} className="flex gap-4">
                  <span className="text-xl font-extrabold tabular-nums text-brand">{n + 1}</span>
                  <span>
                    <strong className="block">{t}</strong>
                    <span className="text-foreground/85">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-bold tracking-tight">Dúvidas comuns</h2>
            <h3 className="mt-5 font-semibold">POP e manual de boas práticas são a mesma coisa?</h3>
            <p className="mt-1 leading-relaxed text-foreground/85">
              Não. O manual descreve o funcionamento do estabelecimento inteiro. O POP explica uma tarefa. Em restaurantes, os dois
              são exigidos pela <LinkNorma>RDC 216/2004 da Anvisa</LinkNorma>.
            </p>
            <h3 className="mt-5 font-semibold">Quem pode assinar o POP?</h3>
            <p className="mt-1 leading-relaxed text-foreground/85">
              Em serviços de alimentação, o responsável pelo estabelecimento aprova, data e assina. Em outras atividades, confira se
              a sua exige um responsável técnico.
            </p>
            <h3 className="mt-5 font-semibold">De quanto em quanto tempo preciso revisar?</h3>
            <p className="mt-1 leading-relaxed text-foreground/85">
              Sempre que mudar um produto, um equipamento ou o jeito de fazer. Mesmo sem mudanças, uma leitura por ano ajuda a achar
              o que ficou velho.
            </p>
            <h3 className="mt-5 font-semibold">O que eu escrevo aqui fica salvo no site?</h3>
            <p className="mt-1 leading-relaxed text-foreground/85">
              Não. O texto fica só no seu aparelho enquanto a página está aberta. Baixe o arquivo antes de sair.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
