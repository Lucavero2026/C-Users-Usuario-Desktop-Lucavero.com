import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { planosAtivos } from "@/lib/planos/banco";
import { AVULSO, PLANOS, reais } from "@/lib/planos/catalogo";

export const metadata: Metadata = {
  title: "Planos do Filmou, virou manual",
  description: "Transforme vídeos em manuais com fotos a partir de R$ 29 por mês. O primeiro manual é grátis e você cancela quando quiser.",
  alternates: { canonical: "/planos" },
};
export const dynamic = "force-dynamic";

const DUVIDAS = [
  ["Como cancelo?", "Em Minha conta, no botão Cancelar assinatura. Não há multa, e você usa o plano até o fim do período pago."],
  ["E se eu me arrepender?", "Em até 7 dias depois de contratar, você desiste em Minha conta e recebe tudo de volta."],
  ["Posso trocar de plano?", "Sim. Ao aumentar, você paga só a diferença e o novo limite vale quando o pagamento cair. Ao diminuir, a troca vale na próxima mensalidade."],
  ["O que conta como um manual?", "Cada vídeo transformado em manual. Se der erro no nosso lado, ele volta para a sua cota. Corrigir o texto e trocar as fotos não conta."],
  ["Os manuais do mês acumulam?", `Não. Os do plano valem até a renovação. Os do pacote avulso não vencem.`],
  ["Como posso pagar?", "Com Pix, boleto ou cartão, na página do Asaas, nosso parceiro de pagamentos."],
];

export default function Pagina() {
  if (!planosAtivos()) notFound();
  return (
    <div className="container-page py-10 sm:py-14">
      <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-5xl">O primeiro manual é grátis</h1>
      <p className="mt-3 max-w-xl text-lg text-muted">Gostou? Escolha quantos manuais quer fazer por mês. Cancele quando quiser, sem multa.</p>

      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PLANOS.map((p) => (
          <li key={p.id} className="card flex flex-col p-6">
            <h2 className="text-lg font-bold">{p.nome}</h2>
            <p className="text-sm text-muted">{p.para}</p>
            <p className="mt-5 text-4xl font-extrabold tracking-tight tabular-nums">
              {reais(p.preco)}
              {p.preco > 0 && <span className="text-base font-medium text-muted"> por mês</span>}
            </p>
            <p className="mt-3 flex-1">
              {p.preco > 0 ? `${p.manuais} manuais por mês, sem a marca do Lucavero` : "1 manual, com a marca do Lucavero"}
            </p>
            <Link
              href={p.preco > 0 ? `/conta?plano=${p.id}` : "/manual-por-video"}
              className="focus-ring mt-6 inline-flex justify-center rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
            >
              {p.preco > 0 ? `Assinar ${p.nome}` : "Fazer o primeiro"}
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-6">
        Precisa só de alguns? <Link href="/conta?plano=avulso" className="font-semibold text-brand underline underline-offset-4">{AVULSO.manuais} manuais por {reais(AVULSO.preco)}</Link>, sem mensalidade.
      </p>

      <section className="mt-14 max-w-3xl">
        <h2 className="text-2xl font-bold">Perguntas comuns</h2>
        <dl className="mt-5 space-y-5">
          {DUVIDAS.map(([p, r]) => (
            <div key={p}>
              <dt className="font-semibold">{p}</dt>
              <dd className="mt-1 text-muted">{r}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
