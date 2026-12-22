import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MinhaConta } from "@/components/planos/MinhaConta";
import { login } from "@/lib/planos/banco";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Minha conta",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function Pagina({ searchParams }: { searchParams: Promise<{ plano?: string | string[] }> }) {
  const dados = login();
  if (!dados) notFound();
  const { plano } = await searchParams;
  return (
    <div className="container-page max-w-3xl py-10 sm:py-14">
      <h1 className="mb-8 text-3xl font-extrabold tracking-tight sm:text-4xl">Minha conta</h1>
      <MinhaConta login={dados} escolhido={typeof plano === "string" ? plano : undefined} whatsapp={SITE.whatsapp} />
    </div>
  );
}
