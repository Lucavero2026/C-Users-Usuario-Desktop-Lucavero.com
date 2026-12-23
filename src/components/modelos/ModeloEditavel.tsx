"use client";

import * as React from "react";
import { FileText, Plus, Printer, X } from "lucide-react";
import { Button } from "@/components/ui";
import type { ModeloPop, PassoModelo } from "@/lib/modelos-pop";

type Item<T> = { id: number; valor: T; novo?: boolean };
const comId = <T,>(lista: T[]): Item<T>[] => lista.map((valor, id) => ({ id, valor }));

/**
 * Texto comum que a pessoa edita direto na folha. O conteúdo fica no próprio
 * HTML: o Google lê, a impressão sai certa e o Word é montado a partir dele.
 */
function Campo({ children, rotulo, foco }: { children: string; rotulo: string; foco?: boolean }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    if (!foco || !ref.current) return;
    ref.current.focus();
    getSelection()?.selectAllChildren(ref.current);
  }, [foco]);
  return (
    <span
      ref={ref}
      className="pop-campo"
      role="textbox"
      aria-multiline="true"
      aria-label={rotulo}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
    >
      {children}
    </span>
  );
}

function useLista<T>(inicial: T[]) {
  const [itens, setItens] = React.useState(() => comId(inicial));
  const proximo = React.useRef(inicial.length);
  return {
    itens,
    incluir: (valor: T) => setItens((l) => [...l, { id: proximo.current++, valor, novo: true }]),
    tirar: (id: number) => setItens((l) => l.filter((i) => i.id !== id)),
  };
}

function Tirar({ rotulo, onClick }: { rotulo: string; onClick: () => void }) {
  return (
    <button type="button" data-tela className="pop-tirar focus-ring" aria-label={rotulo} title="Apagar" onClick={onClick}>
      <X className="h-4 w-4" aria-hidden />
    </button>
  );
}

function Incluir({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" data-tela className="pop-incluir focus-ring" onClick={onClick}>
      <Plus className="h-4 w-4" aria-hidden /> {children}
    </button>
  );
}

function Lista({ nome, itens: inicial }: { nome: string; itens: string[] }) {
  const { itens, incluir, tirar } = useLista(inicial);
  return (
    <section>
      <h2>{nome}</h2>
      <ul>
        {itens.map((i, n) => (
          <li key={i.id}>
            <Campo rotulo={`${nome}, item ${n + 1}`} foco={i.novo}>{i.valor}</Campo>
            <Tirar rotulo={`Apagar item ${n + 1} de ${nome}`} onClick={() => tirar(i.id)} />
          </li>
        ))}
      </ul>
      <Incluir onClick={() => incluir("Novo item")}>Item</Incluir>
    </section>
  );
}

const ESTILO_WORD = `
@page { size: 21cm 29.7cm; margin: 2cm; }
body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #0f172a; }
h2 { font-size: 13pt; margin: 14pt 0 4pt; page-break-after: avoid; } h3 { font-size: 12pt; margin: 10pt 0 2pt; page-break-after: avoid; }
.pop-titulo { font-size: 22pt; margin: 0 0 6pt; }
p { margin: 0 0 4pt; } table { border-collapse: collapse; width: 100%; margin: 8pt 0; }
th, td { border: 1px solid #64748b; padding: 5pt; text-align: left; vertical-align: top; } th { background: #f1f5f9; }
.manual-atencao { background: #fef3c7; padding: 5pt; }`;

export function ModeloEditavel({ modelo }: { modelo: ModeloPop }) {
  const folha = React.useRef<HTMLElement>(null);
  const passos = useLista<PassoModelo>(modelo.passos);

  function baixarWord() {
    if (!folha.current) return;
    const copia = folha.current.cloneNode(true) as HTMLElement;
    // Fora do documento: botões da tela e anúncios que o Google possa inserir.
    // O Word numera os passos sozinho.
    copia.querySelectorAll("[data-tela], .manual-numero, ins, iframe, script, .google-auto-placed").forEach((e) => e.remove());
    copia.querySelector(".pop-assinaturas")?.before(document.createElement("br"));
    copia.querySelectorAll(".pop-campo").forEach((e) => {
      const linhas = (e.textContent ?? "").split("\n");
      e.replaceWith(...linhas.flatMap((l, i) => (i ? [document.createElement("br"), l] : [l])));
    });
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>POP</title><style>${ESTILO_WORD}</style></head><body>${copia.innerHTML}</body></html>`;
    const url = URL.createObjectURL(new Blob(["\ufeff", html], { type: "application/msword" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `pop-${modelo.slug}.doc`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-muted">Clique em qualquer texto para mudar.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={baixarWord}>
            <FileText className="h-4 w-4" aria-hidden /> Baixar em Word
          </Button>
          <Button type="button" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden /> Salvar em PDF ou imprimir
          </Button>
        </div>
      </div>

      <article ref={folha} className="manual-folha" aria-label="Modelo de POP editável">
        <p className="manual-tipo">
          Procedimento operacional padrão · <Campo rotulo="Empresa">Nome da empresa</Campo>
        </p>
        <h2 className="pop-titulo">
          <Campo rotulo="Título">{modelo.titulo}</Campo>
        </h2>
        <p>
          <Campo rotulo="Objetivo">{modelo.objetivo}</Campo>
        </p>

        <table className="pop-dados">
          <tbody>
            <tr>
              <th scope="row">Quem faz</th>
              <td><Campo rotulo="Quem faz">{modelo.responsavel}</Campo></td>
            </tr>
            <tr>
              <th scope="row">Quando</th>
              <td><Campo rotulo="Quando">{modelo.frequencia}</Campo></td>
            </tr>
            <tr>
              <th scope="row">Código e versão</th>
              <td><Campo rotulo="Código e versão">POP 01, versão 1</Campo></td>
            </tr>
          </tbody>
        </table>

        <div className="manual-listas">
          <Lista nome="Materiais" itens={modelo.materiais} />
          <Lista nome="Cuidados" itens={modelo.cuidados} />
        </div>

        <h2>Passo a passo</h2>
        <ol className="pop-passos">
          {passos.itens.map(({ id, valor, novo }, n) => (
            <li key={id}>
              <h3>
                <span className="manual-numero">{n + 1}.</span>{" "}
                <Campo rotulo={`Título do passo ${n + 1}`} foco={novo}>{valor.titulo}</Campo>
                <Tirar rotulo={`Apagar passo ${n + 1}`} onClick={() => passos.tirar(id)} />
              </h3>
              <p>
                <Campo rotulo={`Descrição do passo ${n + 1}`}>{valor.descricao}</Campo>
              </p>
              {valor.atencao && (
                <p className="manual-atencao">
                  <strong>Atenção:</strong> <Campo rotulo={`Atenção do passo ${n + 1}`}>{valor.atencao}</Campo>
                </p>
              )}
            </li>
          ))}
        </ol>
        <Incluir onClick={() => passos.incluir({ titulo: "Novo passo", descricao: "Explique o que fazer." })}>Passo</Incluir>

        <div className="pop-conferencia">
          <Lista nome="Como saber que ficou certo" itens={modelo.conferencia} />
        </div>

        {modelo.registro && (
          <section className="pop-registro">
            <h2>Folha de registro</h2>
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    {modelo.registro.map((c) => (
                      <th key={c} scope="col"><Campo rotulo={`Coluna ${c}`}>{c}</Campo></th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 6 }, (_, l) => (
                    <tr key={l}>
                      {modelo.registro!.map((c) => (
                        <td key={c}>{"\u00a0"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <table className="pop-assinaturas">
          <tbody>
            <tr>
              {["Feito por", "Aprovado por", "Data"].map((t) => (
                <td key={t}>{t}<br />{"\u00a0"}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </article>
    </div>
  );
}
