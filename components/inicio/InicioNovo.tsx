import Link from "next/link";
import type { ReactNode } from "react";

/** Início no layout da prévia consolidada (24/12/2026): saudação, cartões "Agora" e Minha mesa com dados reais. */
export type CartaoNovo = { l: string; n: string; t: string; href: string; ln: string; urg?: boolean; dest?: boolean };
export type ItemNovo = { t: string; d?: string; v?: string; forte?: boolean };

export function InicioNovo({
  etq, titulo, sub, saudacao, cards, saude = [], topo,
}: {
  /** Aparece antes de tudo (parabéns do dia). */
  topo?: ReactNode;
  etq: string; titulo: string; sub: string; saudacao: string;
  cards: CartaoNovo[];
  saude?: string[];
}) {
  return (
    <section className="nv-inicio" aria-label="Início">
      <div className="nv-cab">
        <div className="etq">{etq}</div>
        <h1>{saudacao} <span>{titulo}</span></h1>
        <p className="sub">{sub}</p>
      </div>

      {topo}

      <nav className="nv-acoes" aria-label="Ações rápidas">
        <Link className="principal" href="/assinaturas/pedir">Pedir assinatura</Link>
        <Link href="/providencias">Nova providência</Link>
        <Link href="/avisos">Enviar aviso</Link>
        <Link href="/compromissos">Compromisso</Link>
        <Link href="/despachos/agendar">Agendar despacho</Link>
        <Link href="/fotos">Foto da comarca</Link>
      </nav>

      <h2 className="nv-sec">Agora</h2>
      {/* Uma janela só, uma linha por assunto: rótulo, número e o essencial, e o atalho (28/12/2026). */}
      <ul className="nv-linhas">
        {cards.map((c) => (
          <li key={c.l} className={c.urg ? "nv-ln-urg" : c.dest ? "nv-ln-dest" : undefined}>
            <Link href={c.href}>
              <span className="lb">{c.l}</span>
              <span className="oq"><b>{c.n}</b>{c.n && c.t ? " " : ""}{c.t}</span>
              <span className="ln">{c.ln} →</span>
            </Link>
          </li>
        ))}
      </ul>

      {saude.length > 0 && (
        <p className="nv-saude">
          {saude.map((t) => { const [a, ...b] = t.split(": "); return <span key={t}><b>{a}:</b> {b.join(": ")}</span>; })}
          <Link href="/pauta/preparo">Preparo das audiências →</Link>
        </p>
      )}
    </section>
  );
}
