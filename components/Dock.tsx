"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * Dock de atalhos (29/12/2026): só no computador, com o menu lateral aberto ou recolhido.
 * O ícone sob o mouse cresce e mostra o nome. Sem biblioteca de animação.
 * O botão amarelo "Novo" abre as ações rápidas que antes ficavam em fila no alto do Início.
 */
const ACOES = [
  { href: "/assinaturas/pedir", nome: "Pedir assinatura" },
  { href: "/providencias", nome: "Nova providência" },
  { href: "/avisos", nome: "Enviar aviso" },
  { href: "/compromissos", nome: "Compromisso" },
  { href: "/despachos/agendar", nome: "Agendar despacho" },
  { href: "/fotos", nome: "Foto da comarca" },
];
const DESENHO: Record<string, string> = {
  "/": "M5 12H3l9-9 9 9h-2M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7",
  "/pauta": "M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M16 3v4M8 3v4M4 11h16",
  "/assinaturas": "M4 20h4L18.5 9.5a2.8 2.8 0 0 0-4-4L4 16v4M13.5 6.5l4 4",
  "/providencias": "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2",
  "/custodias": "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4",
  "/plantao": "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9",
};

export function Dock({ itens, ativo, selos = {} }: { itens: { href: string; nome: string }[]; ativo: (h: string) => boolean; selos?: Record<string, number> }) {
  const ref = useRef<HTMLElement>(null);
  const [novo, setNovo] = useState(false);
  useEffect(() => {
    if (!novo) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setNovo(false); };
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setNovo(false); };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fora);
    return () => { document.removeEventListener("keydown", tecla); document.removeEventListener("pointerdown", fora); };
  }, [novo]);
  useEffect(() => {
    const dock = ref.current;
    if (!dock) return;
    const bolas = Array.from(dock.querySelectorAll<HTMLElement>(".dk-bola"));
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alvo = bolas.map(() => 40);
    const atual = bolas.map(() => 40);
    let quadro = 0;
    const passo = () => {
      let mexe = false;
      bolas.forEach((b, k) => {
        atual[k] += (alvo[k] - atual[k]) * 0.28;
        if (Math.abs(alvo[k] - atual[k]) > 0.3) mexe = true; else atual[k] = alvo[k];
        b.style.width = b.style.height = `${atual[k]}px`;
      });
      quadro = mexe ? requestAnimationFrame(passo) : 0;
    };
    const vai = () => { if (!quadro) quadro = requestAnimationFrame(passo); };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch" || calmo) return;
      bolas.forEach((b, k) => {
        const r = b.getBoundingClientRect();
        alvo[k] = 40 + 32 * Math.max(0, 1 - Math.abs(e.clientX - (r.left + r.width / 2)) / 140);
      });
      vai();
    };
    const sai = () => { alvo = alvo.map(() => 40); vai(); };
    dock.addEventListener("pointermove", move);
    dock.addEventListener("pointerleave", sai);
    return () => { dock.removeEventListener("pointermove", move); dock.removeEventListener("pointerleave", sai); if (quadro) cancelAnimationFrame(quadro); };
  }, [itens.length]);
  return (
    <nav ref={ref} className="dk" aria-label="Atalhos">
      {itens.map((i) => (
        <Link key={i.href} href={i.href} aria-label={selos[i.href] ? `${i.nome}, ${selos[i.href]} com você` : i.nome} aria-current={ativo(i.href) ? "page" : undefined}>
          <span className="dk-balao" aria-hidden="true">{i.nome}</span>
          <span className="dk-bola">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={DESENHO[i.href] || DESENHO["/"]} /></svg>
            {selos[i.href] > 0 && <i className="dk-selo" aria-hidden="true">{selos[i.href] > 99 ? "99+" : selos[i.href]}</i>}
          </span>
        </Link>
      ))}
      <div className="dk-novo">
        {novo && (
          <div className="dk-menu" id="dk-menu">
            {ACOES.map((a) => <Link key={a.href} href={a.href} onClick={() => setNovo(false)}>{a.nome}</Link>)}
          </div>
        )}
        <button type="button" aria-expanded={novo} aria-controls={novo ? "dk-menu" : undefined} aria-label={novo ? "Fechar as ações" : "Novo: pedir assinatura, providência, aviso e outras ações"} onClick={() => setNovo((v) => !v)}>
          {!novo && <span className="dk-balao" aria-hidden="true">Novo</span>}
          <span className="dk-bola dk-mais">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d={novo ? "M6 6l12 12M18 6L6 18" : "M12 5v14M5 12h14"} /></svg>
          </span>
        </button>
      </div>
    </nav>
  );
}
