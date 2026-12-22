"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, Loader2, Printer, Trash2, Upload, Video } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { auth, useSessao } from "@/components/planos/sessao";
import type { Login } from "@/lib/planos/banco";
import { LIMITES, type ManualIA, type PassoIA, type Trecho } from "@/lib/manual";
import { abrirVideo, amostrarQuadros, extrairAudio, tirarFoto } from "./video";

type Passo = PassoIA & { id: number; foto: string };
type Manual = Omit<ManualIA, "passos"> & { passos: Passo[] };

const ETAPAS = ["Abrindo o vídeo", "Ouvindo a explicação", "Escrevendo o passo a passo", "Tirando as fotos"];

/** Erro que se resolve escolhendo um plano. */
class FaltaCota extends Error {}

async function enviar<T>(url: string, corpo: BodyInit, tipo: string, acesso: Record<string, string>): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": tipo, ...acesso },
    body: corpo,
  });
  const dados = await res.json().catch(() => ({}));
  if (dados.planos) throw new FaltaCota(dados.error);
  if (!res.ok) throw new Error(dados.error || "Algo deu errado. Tente novamente.");
  return dados as T;
}

const semAssinatura = () => () => {};

export function ManualPorVideo({ login }: { login: Login | null }) {
  const { sessao } = useSessao(login);
  const [semCota, setSemCota] = React.useState(false);
  const [marca, setMarca] = React.useState(false);
  const [arquivo, setArquivo] = React.useState<File | null>(null);
  const [empresa, setEmpresa] = React.useState("");
  const [tarefa, setTarefa] = React.useState("");
  const [etapa, setEtapa] = React.useState(-1);
  const [parte, setParte] = React.useState(0);
  const [erro, setErro] = React.useState("");
  const [semFala, setSemFala] = React.useState(false);
  const [manual, setManual] = React.useState<Manual | null>(null);
  const video = React.useRef<HTMLVideoElement | null>(null);
  const url = React.useRef("");
  const ocupado = etapa >= 0;
  // Antes de a página terminar de carregar, o envio recarregaria a tela e perderia o vídeo.
  const pronto = React.useSyncExternalStore(semAssinatura, () => true, () => false);

  React.useEffect(() => () => URL.revokeObjectURL(url.current), []);

  // As fotos e edições só existem nesta aba: avisa antes de fechar.
  React.useEffect(() => {
    if (!manual) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [manual]);

  function escolher(f: File | undefined) {
    setErro("");
    if (!f) return;
    if (!f.type.startsWith("video/") && !/\.(mp4|mov|m4v|webm|3gp|mkv)$/i.test(f.name)) return setErro("Escolha um arquivo de vídeo.");
    setArquivo(f);
  }

  async function gerar(e: React.FormEvent) {
    e.preventDefault();
    if (!arquivo) return setErro("Escolha o vídeo primeiro.");
    setErro("");
    setSemCota(false);
    try {
      setEtapa(0);
      setParte(0);
      URL.revokeObjectURL(url.current);
      url.current = URL.createObjectURL(arquivo);
      const v = await abrirVideo(url.current);
      video.current = v;
      if (v.duration > LIMITES.duracao) throw new Error("O vídeo passa de 10 minutos. Grave uma tarefa por vídeo.");
      // Só gasta a cota depois de ver que o vídeo abre.
      const acesso: Record<string, string> = {};
      if (login) {
        const { data } = await (await auth(login)).auth.getSession();
        if (!data.session) throw new Error("Sua sessão terminou. Entre de novo.");
        acesso.Authorization = `Bearer ${data.session.access_token}`;
      }
      const quadros = await amostrarQuadros(v, setParte);

      const inicio = await enviar<{ geracao: string; marca: boolean }>("/api/manual/iniciar", "{}", "application/json", acesso);
      if (inicio.geracao) acesso["x-geracao"] = inicio.geracao;
      setMarca(inicio.marca);

      setEtapa(1);
      setParte(0);
      const trechos: Trecho[] = [];
      const pedacos = await extrairAudio(arquivo);
      for (const [i, p] of pedacos.entries()) {
        const r = await enviar<{ trechos: Trecho[] }>("/api/manual/transcrever", p.wav, "audio/wav", acesso);
        trechos.push(...r.trechos.map((t) => ({ ...t, inicio: t.inicio + p.inicio, fim: t.fim + p.inicio })));
        setParte((i + 1) / pedacos.length);
      }
      setSemFala(trechos.length === 0);

      setEtapa(2);
      setParte(0);
      const { manual: m } = await enviar<{ manual: ManualIA }>(
        "/api/manual",
        JSON.stringify({ duracao: v.duration, tarefa, trechos, quadros }),
        "application/json",
        acesso,
      );
      if (!m.passos.length) throw new Error(m.duvidas[0] || "Não encontrei uma tarefa sendo feita neste vídeo.");

      setEtapa(3);
      setParte(0);
      const passos: Passo[] = [];
      for (const [id, p] of m.passos.entries()) {
        passos.push({ ...p, id, foto: await tirarFoto(v, p.tempo, 1280, 0.85) });
        setParte(passos.length / m.passos.length);
      }
      setManual({ ...m, passos });
      window.scrollTo({ top: 0 });
    } catch (err) {
      setSemCota(err instanceof FaltaCota);
      setErro(err instanceof Error ? err.message : "Algo deu errado. Tente novamente.");
    } finally {
      setEtapa(-1);
    }
  }

  if (manual) {
    return (
      <Editor
        manual={manual}
        setManual={setManual}
        empresa={empresa}
        semFala={semFala}
        marca={marca}
        video={video}
        recomecar={() => {
          if (window.confirm("Descartar este manual e começar outro?")) {
            setManual(null);
            setArquivo(null);
          }
        }}
      />
    );
  }

  return (
    <form onSubmit={gerar} className="card p-5 sm:p-7" aria-busy={ocupado}>
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!ocupado) escolher(e.dataTransfer.files[0]);
        }}
        className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border bg-surface-muted px-5 py-9 text-center transition-colors focus-within:border-brand hover:border-brand"
      >
        {arquivo ? <Video className="h-8 w-8 text-brand" aria-hidden /> : <Upload className="h-8 w-8 text-brand" aria-hidden />}
        <span className="break-all font-semibold">{arquivo ? arquivo.name : "Escolher ou gravar o vídeo"}</span>
        <span className="text-sm text-muted">
          {arquivo ? "Toque para trocar" : "Até 10 minutos, de qualquer tamanho. Uma tarefa por vídeo."}
        </span>
        <input
          type="file"
          accept="video/*"
          className="sr-only"
          disabled={ocupado || !pronto}
          onChange={(e) => escolher(e.target.files?.[0])}
        />
      </label>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Nome da empresa (opcional)">
          <Input value={empresa} maxLength={80} onChange={(e) => setEmpresa(e.target.value)} />
        </Field>
        <Field label="Qual é a tarefa? (opcional)">
          <Input
            value={tarefa}
            maxLength={200}
            placeholder="Ex.: limpar a chapa"
            onChange={(e) => setTarefa(e.target.value)}
          />
        </Field>
      </div>

      {erro && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
          {erro}{" "}
          {semCota && <Link href="/conta" className="font-semibold underline underline-offset-4">Ver opções</Link>}
        </p>
      )}

      {ocupado ? (
        <ol className="mt-6 space-y-2.5" aria-live="polite">
          {ETAPAS.map((nome, i) => (
            <li key={nome} className={`flex items-center gap-2.5 ${i > etapa ? "text-muted" : "font-medium"}`}>
              {i < etapa ? (
                <Check className="h-5 w-5 text-emerald-600" aria-hidden />
              ) : i === etapa ? (
                <Loader2 className="h-5 w-5 animate-spin text-brand" aria-hidden />
              ) : (
                <span className="h-5 w-5" />
              )}
              {nome}
              {i === etapa && parte > 0 && <span aria-hidden>{Math.round(parte * 100)}%</span>}
            </li>
          ))}
        </ol>
      ) : login && !sessao ? (
        <Link href="/conta" className="focus-ring mt-6 inline-flex w-full justify-center rounded-full bg-brand px-5 py-3.5 font-semibold text-white hover:bg-brand-600">
          {sessao === undefined ? "Carregando…" : "Entrar ou criar conta grátis"}
        </Link>
      ) : (
        <Button type="submit" disabled={!pronto} className="mt-6 w-full !py-3.5 !text-base">
          Criar o manual
        </Button>
      )}
      <p className="mt-4 text-sm text-muted">
        O vídeo não sai do seu aparelho. Só o áudio e algumas imagens são enviados para a
        inteligência artificial escrever o texto. Peça autorização de quem aparece.
      </p>
    </form>
  );
}

/** Texto editável na tela que imprime como texto comum, crescendo com o conteúdo. */
function Texto({
  valor,
  mudar,
  rotulo,
  className = "",
}: {
  valor: string;
  mudar: (v: string) => void;
  rotulo: string;
  className?: string;
}) {
  return (
    <span className={`manual-texto ${className}`} data-valor={valor + " "}>
      <textarea aria-label={rotulo} rows={1} value={valor} onChange={(e) => mudar(e.target.value)} />
    </span>
  );
}

function Editor({
  manual,
  setManual,
  empresa,
  semFala,
  marca,
  video,
  recomecar,
}: {
  manual: Manual;
  setManual: (m: Manual) => void;
  empresa: string;
  semFala: boolean;
  marca: boolean;
  video: React.RefObject<HTMLVideoElement | null>;
  recomecar: () => void;
}) {
  const [ocupado, setOcupado] = React.useState(false);
  const mudar = (parte: Partial<Manual>) => setManual({ ...manual, ...parte });
  const mudarPasso = (i: number, parte: Partial<Passo>) =>
    mudar({ passos: manual.passos.map((p, j) => (j === i ? { ...p, ...parte } : p)) });

  function mover(i: number, para: number) {
    const passos = [...manual.passos];
    passos.splice(para, 0, ...passos.splice(i, 1));
    mudar({ passos });
  }

  async function outraFoto(i: number, delta: number) {
    const v = video.current;
    if (!v) return;
    const tempo = Math.min(Math.max(manual.passos[i].tempo + delta, 0), v.duration - 0.05);
    setOcupado(true);
    try {
      mudarPasso(i, { tempo, foto: await tirarFoto(v, tempo, 1280, 0.85) });
    } catch {
      /* mantém a foto atual */
    } finally {
      setOcupado(false);
    }
  }

  const listas = [
    { chave: "materiais", nome: "Materiais" },
    { chave: "cuidados", nome: "Cuidados" },
  ] as const;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-muted">Clique em qualquer texto para corrigir.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={recomecar}>
            Fazer outro
          </Button>
          <Button type="button" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden /> Salvar em PDF ou imprimir
          </Button>
        </div>
      </div>

      {(semFala || manual.duvidas.length > 0) && (
        <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950 print:hidden dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          <h2 className="font-bold">Confira antes de usar</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {semFala && <li>Não ouvi explicação no vídeo. O texto foi escrito só pelas imagens.</li>}
            {manual.duvidas.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
          <p className="mt-2 text-sm">Este quadro não aparece no PDF.</p>
        </div>
      )}

      <article className="manual-folha">
        <header>
          <p className="manual-tipo">
            Procedimento operacional padrão{empresa && ` · ${empresa}`}
          </p>
          <h1>
            <Texto rotulo="Título" valor={manual.titulo} mudar={(titulo) => mudar({ titulo })} />
          </h1>
          <Texto rotulo="Objetivo" valor={manual.objetivo} mudar={(objetivo) => mudar({ objetivo })} />
        </header>

        <div className="manual-listas">
          {listas.map(
            ({ chave, nome }) =>
              manual[chave].length > 0 && (
                <section key={chave}>
                  <h2>{nome}</h2>
                  <ListaEditavel itens={manual[chave]} nome={nome} mudar={(l) => mudar({ [chave]: l })} />
                </section>
              ),
          )}
        </div>

        <ol className="manual-passos">
          {manual.passos.map((p, i) => (
            <li key={p.id}>
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element -- foto gerada no navegador */}
                <img src={p.foto} alt={`Passo ${i + 1}: ${p.titulo}`} />
                <figcaption className="print:hidden">
                  <span>Trocar foto:</span>
                  {[-3, -1, 1, 3].map((d) => (
                    <button key={d} type="button" disabled={ocupado} onClick={() => outraFoto(i, d)}>
                      {d > 0 ? `+${d}` : `−${-d}`} s
                    </button>
                  ))}
                </figcaption>
              </figure>
              <div>
                <h3>
                  <span className="manual-numero">{i + 1}</span>
                  <Texto rotulo={`Título do passo ${i + 1}`} valor={p.titulo} mudar={(titulo) => mudarPasso(i, { titulo })} />
                </h3>
                <Texto rotulo={`Descrição do passo ${i + 1}`} valor={p.descricao} mudar={(descricao) => mudarPasso(i, { descricao })} />
                {p.atencao && (
                  <div className="manual-atencao">
                    <strong>Atenção</strong>
                    <Texto rotulo={`Atenção do passo ${i + 1}`} valor={p.atencao} mudar={(atencao) => mudarPasso(i, { atencao })} />
                  </div>
                )}
                <div className="manual-acoes print:hidden">
                  <button type="button" aria-label={`Subir passo ${i + 1}`} disabled={ocupado || i === 0} onClick={() => mover(i, i - 1)}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Descer passo ${i + 1}`}
                    disabled={ocupado || i === manual.passos.length - 1}
                    onClick={() => mover(i, i + 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Apagar passo ${i + 1}`}
                    disabled={ocupado || manual.passos.length === 1}
                    onClick={() => mudar({ passos: manual.passos.filter((_, j) => j !== i) })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>

        {manual.conferencia.length > 0 && (
          <section>
            <h2>Como saber que ficou certo</h2>
            <ListaEditavel itens={manual.conferencia} nome="Conferência" mudar={(conferencia) => mudar({ conferencia })} />
          </section>
        )}

        <footer className="manual-assinaturas">
          <span>Responsável</span>
          <span>Aprovado por</span>
          <span>Data</span>
        </footer>
        {marca && <p className="manual-marca">Feito com o Filmou, virou manual, em lucavero.com</p>}
      </article>
    </div>
  );
}

function ListaEditavel({ itens, nome, mudar }: { itens: string[]; nome: string; mudar: (l: string[]) => void }) {
  return (
    <ul>
      {itens.map((item, i) => (
        <li key={i}>
          <Texto
            rotulo={`${nome}, item ${i + 1}`}
            valor={item}
            mudar={(v) => mudar(v ? itens.map((x, j) => (j === i ? v : x)) : itens.filter((_, j) => j !== i))}
          />
        </li>
      ))}
    </ul>
  );
}
