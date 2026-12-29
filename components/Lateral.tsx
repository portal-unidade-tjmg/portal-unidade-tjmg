"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ITENS, MAIS } from "./Nav";

/** Menu lateral fixo (computador). No celular e no tablet continua o menu do topo. */
export function Lateral({ sigla = "TJ", titulo = "", sub = "", nome, papel, magistrado = false, chefia = false, admin = false, produtividade = false, raioX = false, infancia = false, plantao = false }: {
  sigla?: string; titulo?: string; sub?: string; nome: string; papel: string; magistrado?: boolean; chefia?: boolean; admin?: boolean; produtividade?: boolean; raioX?: boolean; infancia?: boolean; plantao?: boolean;
}) {
  const path = usePathname();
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
      <div className="lat-quem"><b>{nome}</b>{papel && <span>{papel}</span>}</div>
    </aside>
  );
}
