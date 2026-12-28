"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { IconeAbaixo, IconeMenu } from "./icones";

export const ITENS = [
  { href: "/", nome: "Início" },
  { href: "/pauta", nome: "Pauta" },
  { href: "/assinaturas", nome: "Assinaturas" },
  { href: "/providencias", nome: "Providências" },
  { href: "/compromissos", nome: "Compromissos" },
  { href: "/prioridades", nome: "OAB" },
  { href: "/numeros", nome: "Números" },
];
export const MAIS = [
  { href: "/pauta/preparo", nome: "Preparo das audiências" },
  { href: "/despachos/agendar", nome: "Agendar despacho (advocacia)" },
  { href: "/orientacoes", nome: "Orientações" },
  { href: "/modelos", nome: "Modelos" },
  { href: "/duvidas", nome: "Dúvidas" },
  { href: "/sistemas", nome: "Sistemas" },
  { href: "/equipe", nome: "Equipe" },
  { href: "/contatos", nome: "Contatos" },
  { href: "/avisos", nome: "Enviar aviso" },
  { href: "/fotos", nome: "Fotos da comarca" },
];

function useAtivo() {
  const path = usePathname();
  return (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
}

/** Faixa de navegação (computador e tablet). */
export function Nav({ magistrado = false, chefia = false, admin = false, produtividade = false, raioX = false }: { magistrado?: boolean; chefia?: boolean; admin?: boolean; produtividade?: boolean; raioX?: boolean }) {
  const ativo = useAtivo();
  const mais = useRef<HTMLDetailsElement>(null);
  const maisAtivo = MAIS.some((i) => ativo(i.href));
  return (
    <nav className="nav" aria-label="Seções">
      <div className="nav-in">
        {ITENS.map((i) => (
          <Link key={i.href} href={i.href} aria-current={ativo(i.href) ? "page" : undefined}>
            {i.nome}
          </Link>
        ))}
        <details className="nav-mais" ref={mais}>
          <summary aria-current={maisAtivo ? "page" : undefined}>
            Mais <IconeAbaixo size={14} />
          </summary>
          <div>
            {MAIS.map((i) => (
              <Link key={i.href} href={i.href} aria-current={ativo(i.href) ? "page" : undefined} onClick={() => mais.current?.removeAttribute("open")}>
                {i.nome}
              </Link>
            ))}
          </div>
        </details>
        <span className="nav-papeis">
          {chefia && (
            <Link href="/chefia" className="nav-mag" aria-current={ativo("/chefia") ? "page" : undefined}>
              Chefia
            </Link>
          )}
          {raioX && (
            <Link href="/raio-x" className="nav-mag" aria-current={ativo("/raio-x") ? "page" : undefined}>
              Raio-X
            </Link>
          )}
          {produtividade && (
            <Link href="/produtividade" className="nav-mag" aria-current={ativo("/produtividade") ? "page" : undefined}>
              Produtividade
            </Link>
          )}
          {admin && (
            <Link href="/pessoas" className="nav-mag" aria-current={ativo("/pessoas") ? "page" : undefined}>
              Pessoas
            </Link>
          )}
          {magistrado && (
            <Link href="/magistrado" className="nav-mag" aria-current={ativo("/magistrado") ? "page" : undefined}>
              Magistrado
            </Link>
          )}
        </span>
      </div>
    </nav>
  );
}

/** Botão "Menu" do celular, com todas as seções. */
export function MenuCel({ magistrado = false, chefia = false, admin = false, produtividade = false, raioX = false }: { magistrado?: boolean; chefia?: boolean; admin?: boolean; produtividade?: boolean; raioX?: boolean }) {
  const ativo = useAtivo();
  const ref = useRef<HTMLDetailsElement>(null);
  const todos = [
    ...ITENS,
    ...MAIS,
    ...(chefia ? [{ href: "/chefia", nome: "Chefia" }] : []),
    ...(admin ? [{ href: "/pessoas", nome: "Pessoas" }] : []),
    ...(raioX ? [{ href: "/raio-x", nome: "Raio-X" }] : []),
    ...(produtividade ? [{ href: "/produtividade", nome: "Produtividade" }] : []),
    ...(magistrado ? [{ href: "/magistrado", nome: "Magistrado" }] : []),
  ];
  return (
    <details className="menu-cel" ref={ref}>
      <summary>
        <IconeMenu size={17} /> Menu
      </summary>
      <div>
        {todos.map((i) => (
          <Link key={i.href} href={i.href} aria-current={ativo(i.href) ? "page" : undefined} onClick={() => ref.current?.removeAttribute("open")}>
            {i.nome}
          </Link>
        ))}
      </div>
    </details>
  );
}
