"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { peDaFolha } from "@/lib/folha";

/**
 * Abas sobre a paisagem: cada aba mostra a quantidade, o que vem
 * primeiro e o que vence; o toque abre os detalhes abaixo, e outro toque fecha. Uma aberta por vez.
 * No celular vira uma lista. A aba vai para o endereço (#assinar), então os links levam direto a ela.
 */
export type AbaPaisagem = {
  id: string; titulo: string; n?: number;
  /** No lugar do número, quando a aba não é uma contagem ("42%", um ícone…). */
  valor?: React.ReactNode;
  resumo: string; alerta?: string;
  /** Abre mesmo com zero (formulários, "nada por aqui" que importa). */
  sempre?: boolean;
  /** Outros endereços que levam a esta aba. */
  tambem?: string[];
  conteudo: React.ReactNode;
  /** A leitura falhou e não há cópia guardada: mostra "–" no lugar do número. */
  faltou?: boolean;
};

export function AbasPaisagem({ abas, rotulo, inicial = "" }: { abas: AbaPaisagem[]; rotulo: string; inicial?: string }) {
  const [aberta, setAberta] = useState(inicial);
  const raiz = useRef<HTMLDivElement>(null);
  const atuais = useRef(abas);
  const espera = useRef(""); // aba pedida que ainda não chegou (a página está sendo lida de novo)

  const mostrar = useCallback((id: string) => requestAnimationFrame(() => {
    const el = document.getElementById(`ap-${id}`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const f = peDaFolha(el);
    if (f) {
      // Dentro de uma folha: onde a aba fica se a rolagem parar no pé (a folha presa não muda de lugar depois dele).
      const dist = r.top - f.cam.getBoundingClientRect().top;
      const topo = f.inicio + dist - Math.min(scrollY, Math.max(f.pe, f.inicio));
      if (topo >= 70 && topo < innerHeight * 0.55) { if (scrollY > f.limite) scrollTo({ top: Math.max(f.pe, f.inicio), behavior: "instant" }); return; }
      scrollTo({ top: f.inicio + dist - 90, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    if (r.top >= 70 && r.top < innerHeight * 0.55) return;
    window.scrollTo({ top: scrollY + r.top - 90, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }), []);

  useEffect(() => {
    const doHash = () => {
      const h = location.hash.slice(1);
      const a = h && atuais.current.find((x) => x.id === h || x.tambem?.includes(h));
      if (a) { setAberta(a.id); mostrar(a.id); }
    };
    // Já nesta página, o endereço muda sem "hashchange": quem pede avisa por "abrir-aba" (lib/abrirAba).
    const pedida = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      setAberta(id);
      if (atuais.current.some((x) => x.id === id)) mostrar(id);
      else espera.current = id;
    };
    doHash();
    // Link para a mesma página (ex.: "Abrir →" do Início, que aponta para /#comigo) troca o endereço sem "hashchange":
    // confere de novo logo depois do clique, senão o quadro não abre nem vem para a vista.
    const clique = (e: MouseEvent) => { if ((e.target as Element | null)?.closest?.('a[href*="#"]')) window.setTimeout(doHash, 150); };
    document.addEventListener("click", clique);
    window.addEventListener("hashchange", doHash);
    window.addEventListener("abrir-aba", pedida);
    return () => { window.removeEventListener("hashchange", doHash); window.removeEventListener("abrir-aba", pedida); document.removeEventListener("click", clique); };
  }, [mostrar]);
  useEffect(() => {
    atuais.current = abas;
    if (espera.current && abas.some((x) => x.id === espera.current)) { mostrar(espera.current); espera.current = ""; }
  }, [abas, mostrar]);

  const tocar = (id: string, ativa: boolean) => {
    espera.current = "";
    setAberta(ativa ? "" : id);
    history.replaceState(history.state, "", ativa ? location.pathname + location.search : `#${id}`);
    if (!ativa) mostrar(id);
  };
  const q = abas.length;
  const porLinha = q <= 6 ? q : q <= 8 ? 4 : 5;
  return (
    <div className="ap" data-n={porLinha} style={{ ["--q" as string]: porLinha }} role="group" aria-label={rotulo} ref={raiz}>
      {abas.map((x, i) => {
        const a = x.faltou ? { ...x, n: undefined, valor: "–", resumo: "Não foi possível ler agora. Tente de novo em um minuto.", alerta: undefined } : x;
        const vazia = x.faltou || !a.n && a.valor === undefined && !a.sempre;
        const ativa = aberta === a.id && !vazia;
        const txt = a.valor ?? (a.n || 0).toLocaleString("pt-BR");
        const tam = typeof txt !== "string" || txt.length < 3 ? "" : txt.length === 3 ? " me" : txt.length > 6 ? " mi" : " gr";
        return (
          <Fragment key={a.id}>
            <button type="button" id={`ap-${a.id}`} className={`ap-aba${x.faltou ? " falta" : ""}${i >= porLinha ? " baixo" : ""}${i % porLinha === 0 ? " prim" : ""}`} aria-expanded={ativa} aria-controls={ativa ? `app-${a.id}` : undefined} disabled={vazia} onClick={() => tocar(a.id, ativa)}>
              <span className={`ap-n${tam}`}>{txt}</span>
              <span className="ap-tx">
                <span className="ap-tit">{a.titulo}</span>
                <span className="ap-res">{a.resumo}</span>
                {a.alerta && <span className="ap-al">{a.alerta}</span>}
              </span>
              {!vazia && <svg className="ap-seta" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 7.5l5 5 5-5" /></svg>}
            </button>
            {ativa && (
              <div className="ap-p" id={`app-${a.id}`} role="region" aria-labelledby={`ap-${a.id}`}>
                <div className="ap-ph"><h2>{a.titulo}</h2>{Boolean(a.n) && a.n! < 1000 && <span className="tn">{a.n}</span>}</div>
                {a.conteudo}
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
