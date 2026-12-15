"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Mesa do juiz em abas (aprovada em 13/12/2026): Agora · Assinar · Providências · Unidade · Números.
 * Uma aba por vez; o indicador escuro desliza até a aba da vez e o conteúdo entra pelo lado
 * de onde veio. A aba fica no endereço (#assinar, #providencias…), então links e o voltar funcionam.
 */
export type Aba = { id: string; rotulo: string; n?: number; urg?: boolean; conteudo: React.ReactNode };

export function AbasMesa({ abas }: { abas: Aba[] }) {
  const [atual, setAtual] = useState(0);
  const [dir, setDir] = useState<"d" | "e">("d");
  const lista = useRef<HTMLDivElement>(null);
  const ind = useRef<HTMLSpanElement>(null);

  const poeInd = useCallback(() => {
    const b = lista.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[atual];
    if (!b || !ind.current) return;
    ind.current.style.width = `${b.offsetWidth}px`;
    ind.current.style.transform = `translateX(${b.offsetLeft}px)`;
  }, [atual]);

  const vai = useCallback((i: number, foco = false) => {
    setAtual((a) => { setDir(i >= a ? "d" : "e"); return i; });
    const id = abas[i]?.id;
    if (id && location.hash !== `#${id}`) history.replaceState(null, "", `#${id}`);
    if (foco) lista.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[i]?.focus();
  }, [abas]);

  useEffect(() => {
    const doHash = () => {
      const i = abas.findIndex((a) => `#${a.id}` === location.hash);
      if (i >= 0) vai(i);
    };
    doHash();
    window.addEventListener("hashchange", doHash);
    return () => window.removeEventListener("hashchange", doHash);
  }, [abas, vai]);

  useEffect(() => {
    poeInd();
    const ro = new ResizeObserver(poeInd);
    if (lista.current) ro.observe(lista.current);
    document.fonts?.ready.then(poeInd);
    return () => ro.disconnect();
  }, [poeInd]);

  return (
    <div className="mesa-abas">
      <div className="mesa-abas-l" role="tablist" aria-label="Partes da mesa" ref={lista}>
        <span className="mesa-abas-ind" ref={ind} aria-hidden="true" />
        {abas.map((a, i) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`aba-${a.id}`}
            aria-controls={`painel-${a.id}`}
            aria-selected={i === atual}
            tabIndex={i === atual ? 0 : -1}
            onClick={() => vai(i)}
            onKeyDown={(e) => {
              const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (e.key === "Home") { e.preventDefault(); vai(0, true); return; }
              if (e.key === "End") { e.preventDefault(); vai(abas.length - 1, true); return; }
              if (!d) return;
              e.preventDefault();
              vai((i + d + abas.length) % abas.length, true);
            }}
          >
            {a.rotulo}
            {a.n ? <i className={`mesa-abas-n${a.urg ? " urg" : ""}`}>{a.n}</i> : null}
          </button>
        ))}
      </div>
      {abas.map((a, i) => (
        <div
          key={a.id}
          role="tabpanel"
          id={`painel-${a.id}`}
          aria-labelledby={`aba-${a.id}`}
          hidden={i !== atual}
          className={`mesa-painel ${i === atual ? `vem-${dir}` : ""}`}
          tabIndex={0}
        >
          {a.conteudo}
        </div>
      ))}
    </div>
  );
}
