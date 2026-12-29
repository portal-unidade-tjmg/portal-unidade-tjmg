"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

type Estado = "r" | "s" | "a"; // recolhida | semiaberta | aberta

/**
 * Caixa do Início: nasce semiaberta (mostra o começo), abre inteira em "Ver tudo" e recolhe pela seta.
 * O navegador lembra como cada caixa ficou (localStorage; se não puder gravar, vale só nesta visita).
 */
export default function Caixa({ id, titulo, resumo, urgente, altura = 360, link, inicial = "s", vazia, tambem, memoria, aviso, children }: {
  id: string; titulo: string; resumo?: string; urgente?: boolean; altura?: number;
  /** Como nasce na primeira visita: "s" semiaberta (padrão) ou "r" recolhida. */
  inicial?: "s" | "r";
  /** Nada para mostrar: fica só a linha do título, sem seta. */
  vazia?: boolean;
  /** Atenção que não é urgência (ex.: risco de redesignação): selo discreto, sem vermelho. */
  aviso?: string;
  /** Nome com que o navegador lembra o estado, quando o id se repete em outra página. */
  memoria?: string;
  /** Outros endereços (#…) que abrem esta caixa. */
  tambem?: string[];
  link?: { href: string; rotulo: string }; children: ReactNode;
}) {
  const [estado, setEstado] = useState<Estado>(inicial);
  const [sobra, setSobra] = useState(false);
  const corpo = useRef<HTMLDivElement>(null);
  const idCorpo = useId();
  const chave = `caixa:${memoria || id}`;

  const muda = (e: Estado) => {
    setEstado(e);
    try { window.localStorage.setItem(chave, e); } catch { /* sem armazenamento: vale só nesta visita */ }
  };

  useEffect(() => {
    try {
      const v = window.localStorage.getItem(chave);
      if (v === "r" || v === "s" || v === "a") setEstado(v);
    } catch { /* idem */ }
    // Link que aponta para algo dentro da caixa (ex.: /#comigo) abre a caixa inteira.
    const abreSeAlvo = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (!h) return;
      const alvo = document.getElementById(h) || document.getElementById(`ap-${h}`); // as abas de dentro usam o prefixo "ap-"
      if (!(h === id || tambem?.includes(h) || (alvo && corpo.current && (corpo.current.contains(alvo) || alvo.contains(corpo.current))))) return;
      setEstado("a");
      // Traz o alvo para a vista: os quadros de dentro usam "ap-<nome>", que o navegador não acha sozinho (29/12/2026).
      window.setTimeout(() => {
        const el = document.getElementById(h) || document.getElementById(`ap-${h}`) || document.getElementById(id);
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.top >= 70 && r.top < window.innerHeight * 0.55) return;
        window.scrollTo({ top: window.scrollY + r.top - 90, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }, 80);
    };
    // Pedido vindo da própria página (lib/abrirAba): abre e traz a caixa para a vista.
    const pedida = (e: Event) => {
      const alvo = (e as CustomEvent<string>).detail;
      const el = document.getElementById(alvo) || document.getElementById(`ap-${alvo}`);
      const dentro = !!el && !!corpo.current?.contains(el);
      if (alvo !== id && !tambem?.includes(alvo) && !dentro) return;
      setEstado("a");
      if (!dentro) document.getElementById(id)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    // Link para a mesma página troca o endereço sem "hashchange": confere de novo logo depois do clique.
    const clique = (e: MouseEvent) => { if ((e.target as Element | null)?.closest?.('a[href*="#"]')) window.setTimeout(abreSeAlvo, 120); };
    document.addEventListener("click", clique);
    abreSeAlvo();
    window.addEventListener("hashchange", abreSeAlvo);
    window.addEventListener("abrir-aba", pedida);
    return () => { window.removeEventListener("hashchange", abreSeAlvo); window.removeEventListener("abrir-aba", pedida); document.removeEventListener("click", clique); };
  }, [chave, id]);

  useEffect(() => {
    const el = corpo.current;
    if (!el) return;
    const mede = () => setSobra(el.scrollHeight > altura + 24);
    mede();
    const ro = new ResizeObserver(mede);
    ro.observe(el);
    Array.from(el.children).forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  }, [altura, estado]);

  const recolhida = vazia || estado === "r";
  // Sem meio-termo (29/12/2026): a caixa fica inteira ou recolhida pela seta do cabeçalho; nada é cortado no meio.
  const cortada = false;
  return (
    <section className={`cx${recolhida ? " cx-rec" : ""}${urgente ? " cx-urg" : ""}${vazia ? " cx-vazia" : ""}`} id={id} aria-labelledby={`${idCorpo}-t`}>
      <header className="cx-cab">
        {!vazia && <button type="button" className="cx-seta" aria-expanded={!recolhida} aria-controls={idCorpo}
          onClick={() => muda(recolhida ? "s" : "r")}>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span className="cx-so-leitor">{recolhida ? "Abrir" : "Recolher"} {titulo}</span>
        </button>}
        <h2 className="cx-tt" id={`${idCorpo}-t`}>{titulo}</h2>
        {resumo && <span className="cx-res">{urgente && <i aria-hidden="true" />}{resumo}</span>}
        {aviso && <span className="cx-aviso">{aviso}</span>}
        {link && <a className="cx-ln" href={link.href}>{link.rotulo}</a>}
      </header>
      <div className={`cx-corpo${cortada ? " cx-cortada" : ""}`} id={idCorpo} ref={corpo} hidden={recolhida}
        style={cortada ? { maxHeight: altura } : undefined}>
        {children}
      </div>
      {false && !recolhida && sobra && (
        <button type="button" className="cx-mais" onClick={() => muda(estado === "a" ? "s" : "a")}>
          {estado === "a" ? "Mostrar menos" : "Ver tudo"}
        </button>
      )}
    </section>
  );
}
