"use client";
import { useState } from "react";
import { IconeAbaixo, IconeGrade } from "./icones";

export type Atalho = { sigla?: string; desc: string; url: string; icone?: React.ReactNode };

const CORES = ["#1e6b52", "#2c5f8f", "#8e2a3b", "#39586D", "#6a4c93", "#b8861b"];

function Bloco({ l, i }: { l: Atalho; i: number }) {
  return (
    <a href={l.url} target="_blank" rel="noreferrer" title={l.desc} style={{ ["--tom" as string]: CORES[i % CORES.length] }}>
      <span className="rapido-ic">{l.icone ?? <span className="rapido-letra">{(l.sigla || "").slice(0, 2)}</span>}</span>
      <span className="rapido-s">{l.sigla}</span>
      <span className="rapido-d">{l.desc}</span>
    </a>
  );
}

/** Acesso rápido aos sistemas: os principais à vista; "Mais" abre o restante na própria página. */
export function AcessoRapido({ principais, grupos }: { principais: Atalho[]; grupos: { grupo: string; links: Atalho[] }[] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="rapido-wrap">
      <nav className="rapido" aria-label="Acesso rápido aos sistemas">
        {principais.map((l, i) => <Bloco key={l.url} l={l} i={i} />)}
        <button type="button" className={"rapido-mais" + (aberto ? " aberto" : "")} aria-expanded={aberto} aria-controls="rapido-todos" onClick={() => setAberto((v) => !v)} style={{ ["--tom" as string]: "#3a413c" }}>
          <span className="rapido-ic"><IconeGrade size={21} /></span>
          <span className="rapido-s">{aberto ? "Menos" : "Mais"}</span>
          <span className="rapido-d">{aberto ? "Recolher" : "Todos os sistemas"} <IconeAbaixo size={13} /></span>
        </button>
      </nav>
      {aberto && (
        <div id="rapido-todos" className="rapido-todos">
          {grupos.map((g, gi) => (
            <div key={g.grupo}>
              <h3>{g.grupo}</h3>
              <div className="rapido">
                {g.links.map((l, i) => <Bloco key={l.url} l={l} i={gi * 2 + i} />)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
