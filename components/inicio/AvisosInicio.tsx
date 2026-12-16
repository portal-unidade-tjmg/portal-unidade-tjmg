"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { descobrirFolha } from "@/lib/folha";

/** Avisos do Início (16/12/2026): títulos à esquerda, leitura inteira à direita; no celular, o texto abre sob o título. */
export type AvisoIni = { id: string; data: string; categoria?: string; titulo: string; texto: string; naoLido: boolean; reacoes?: React.ReactNode };

export function AvisosInicio({ avisos }: { avisos: AvisoIni[] }) {
  const [sel, setSel] = useState(avisos[0]?.id || "");
  const atual = avisos.some((a) => a.id === sel) ? sel : "";
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => { descobrirFolha(raiz.current); }, [sel]);
  const tocar = (id: string) => setSel(id === atual && matchMedia("(max-width: 900px)").matches ? "" : id);
  return (
    <div className="avi" ref={raiz} style={{ gridTemplateRows: `repeat(${avisos.length}, auto) 1fr` }}>
      {avisos.map((a) => (
        <Fragment key={a.id}>
          <button type="button" className="avi-i" aria-expanded={a.id === atual} onClick={() => tocar(a.id)}>
            <span className="avi-m tn">{a.data}{a.categoria && a.categoria !== "Informativo" ? ` · ${a.categoria}` : ""}{a.naoLido && <em>sem a sua reação</em>}</span>
            <b>{a.titulo}</b>
          </button>
          {a.id === atual && (
            <article className="avi-p" style={{ gridRow: `1 / ${avisos.length + 2}` }}>
              <h3>{a.titulo}</h3>
              {a.texto && <p>{a.texto}</p>}
              {a.reacoes}
            </article>
          )}
        </Fragment>
      ))}
    </div>
  );
}
