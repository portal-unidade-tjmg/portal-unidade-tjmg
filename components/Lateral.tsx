"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Dock } from "./Dock";
import { ITENS, MAIS } from "./Nav";

/** Menu lateral fixo (computador). No celular e no tablet continua o menu do topo. */
export function Lateral({ selos = {}, sigla = "TJ", titulo = "", sub = "", nome, papel, magistrado = false, chefia = false, admin = false, produtividade = false, raioX = false, infancia = false, plantao = false }: {
  selos?: Record<string, number>; sigla?: string; titulo?: string; sub?: string; nome: string; papel: string; magistrado?: boolean; chefia?: boolean; admin?: boolean; produtividade?: boolean; raioX?: boolean; infancia?: boolean; plantao?: boolean;
}) {
  const path = usePathname();
  // Menu lateral recolhível: a tecla M recolhe e devolve o menu no computador; a escolha fica guardada no navegador.
  const [recolhido, setRecolhido] = useState(false);
  const alterna = useCallback(() => setRecolhido((r) => {
    const n = !r;
    document.documentElement.classList.toggle("lat-rec", n);
    try { localStorage.setItem("lateral", n ? "r" : "a"); } catch { /* sem armazenamento: vale só para esta visita */ }
    return n;
  }), []);
  useEffect(() => {
    let guardado = "";
    try { guardado = localStorage.getItem("lateral") || ""; } catch { /* idem */ }
    if (guardado === "r") { document.documentElement.classList.add("lat-rec"); setRecolhido(true); }
    const k = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || window.innerWidth < 1101) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.key === "m" || e.key === "M") { e.preventDefault(); alterna(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [alterna]);
  const ativo = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  // Ordem da prévia consolidada (24/12/2026); cada item só aparece para quem tem acesso à página.
  const gestao = [
    ...(raioX ? [{ href: "/raio-x", nome: "Raio-X" }] : []),
    ...(produtividade ? [{ href: "/produtividade", nome: "Produtividade" }] : []),
    ...(admin ? [{ href: "/pessoas", nome: "Pessoas" }] : []),
    ...(magistrado ? [{ href: "/magistrado", nome: "Magistrado" }] : []),
    ...(chefia ? [{ href: "/chefia", nome: "Chefia" }] : []),
    ...(infancia ? [{ href: "/infancia", nome: "Infância e Juventude" }] : []),
    ...(admin ? [{ href: "/usuarios", nome: "Usuários" }] : []),
  ];

  const grupo = (titulo: string, itens: { href: string; nome: string }[]) =>
    itens.length > 0 && (
      <div className="lat-grupo">
        <span className="lat-tit">{titulo}</span>
        {itens.map((i) => (
          <Link key={i.href} href={i.href} aria-current={ativo(i.href) ? "page" : undefined}>{i.nome}</Link>
        ))}
      </div>
    );
  return (
    <>
    <button type="button" className="lat-volta" onClick={alterna} aria-label="Mostrar o menu (tecla M)" title="Mostrar o menu (tecla M)"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>Menu <kbd>M</kbd></button>
    {recolhido && <Dock selos={selos} ativo={ativo} itens={[...ITENS.slice(0, 4), ...(plantao ? [{ href: "/plantao", nome: "Plantão" }] : [])]} />}
    <aside className="lateral" aria-label="Menu do portal">
      <Link href="/" className="lat-marca" aria-label="Início">
        <svg width={36} height={36} viewBox="0 0 40 40" aria-hidden="true" className="monograma">
          <rect x="0" y="0" width="40" height="40" rx="4" fill="#FFFFFF" />
          <text x="20" y="25.5" textAnchor="middle" fontFamily="Raleway, system-ui, sans-serif" fontWeight="800" fontSize={sigla.length > 2 ? "12" : "15"} fill="#071D41">{sigla}</text>
        </svg>
        <span><b>{titulo}</b>{sub && <small>{sub}</small>}</span>
      </Link>
      <nav className="lat-nav" aria-label="Seções">
        {/* Seção extraordinária, à parte da rotina: só aparece para quem participa do plantão. */}
        {plantao && grupo("Plantão", [{ href: "/plantao", nome: "Mesa do plantão" }])}
        {grupo("Dia a dia", ITENS)}
        {grupo("Gestão", gestao)}
        {grupo("Mais", [...MAIS, ...(infancia ? [{ href: "/rede", nome: "Rede" }] : []), { href: "/busca", nome: "Busca" }, { href: "/privacidade", nome: "Privacidade" }])}
      </nav>
      <button type="button" className="lat-recolhe" onClick={alterna} aria-expanded={!recolhido}>Recolher o menu <kbd>M</kbd></button>
      <div className="lat-quem"><b>{nome}</b>{papel && <span>{papel}</span>}</div>
    </aside>
    </>
  );
}
