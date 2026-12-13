import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import Link from "next/link";
import { CIVEL, CONTATOS, CRIMINAL, DUVIDAS, MODELOS, SISTEMAS, URGENCIAS } from "@/lib/conteudo";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Busca" };

type Res = { titulo: string; trecho: string; href: string; onde: string; externo?: boolean };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function indice(): Res[] {
  return [
    ...CRIMINAL.map((d) => ({ titulo: `${d.cod ? d.cod + " " : ""}${d.titulo}`, trecho: d.texto, href: `/orientacoes${d.cod ? "#" + d.cod.toLowerCase() : ""}`, onde: "Orientações, criminal" })),
    ...CIVEL.map((d) => ({ titulo: `${d.cod} ${d.titulo}`, trecho: d.texto, href: `/orientacoes#${d.cod.toLowerCase()}`, onde: "Orientações, cível" })),
    ...DUVIDAS.flatMap((g) => g.itens.map((q) => ({ titulo: q.p, trecho: q.r, href: "/duvidas", onde: `Dúvidas, ${g.grupo.toLowerCase()}` }))),
    ...SISTEMAS.flatMap((g) => g.links.map((l) => ({ titulo: l.nome, trecho: l.desc, href: l.url, onde: "Sistemas", externo: true }))),
    ...CONTATOS.flatMap((g) => g.itens.map((c) => ({ titulo: c.nome, trecho: [c.tel, c.email, c.obs].filter(Boolean).join(", ") || g.grupo, href: "/contatos", onde: "Contatos" }))),
    ...MODELOS.map((m) => ({ titulo: `Modelos: ${m.nome}`, trecho: m.desc, href: "/modelos", onde: "Modelos" })),
    ...URGENCIAS.map((u) => ({ titulo: u.nome, trecho: `${u.quando}. ${u.prazo}`, href: "/assinaturas/pedir", onde: "Pedir assinatura" })),
  ];
}

export default async function Busca({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireUser();
  const q = ((await searchParams).q || "").trim();
  const termos = norm(q).split(/\s+/).filter((t) => t.length > 1);
  const res = termos.length
    ? indice()
        .map((r) => {
          const tt = norm(r.titulo);
          const tx = norm(r.trecho);
          const ok = termos.every((t) => tt.includes(t) || tx.includes(t));
          const score = termos.reduce((s, t) => s + (tt.includes(t) ? 3 : 0) + (tx.includes(t) ? 1 : 0), 0);
          return { r, ok, score };
        })
        .filter((x) => x.ok)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.r)
    : [];

  return (
    <main className="pagina estreita">
      <div>
        <TituloPagina etq="Busca" a="Buscar" b="no portal." />
        <form action="/busca" role="search" style={{ marginTop: 16, display: "flex", gap: 10 }}>
          <label className="busca" style={{ width: "100%", height: 44 }}>
            <span className="sr-only">Buscar no portal</span>
            <input name="q" defaultValue={q} placeholder="Ex.: citação negativa, embargos, presídio" />
          </label>
          <button className="btn btn-principal" type="submit">Buscar</button>
        </form>
      </div>
      {q && (
        <section aria-live="polite">
          <p className="muted" style={{ fontSize: 14, margin: "0 0 8px" }}>
            {res.length === 0 ? `Nada encontrado para “${q}”. Tente outra palavra, como “citação”, “embargos” ou “presídio”.` : `${res.length} resultado${res.length === 1 ? "" : "s"} para “${q}”`}
          </p>
          {res.map((r, i) =>
            r.externo ? (
              <a key={i} href={r.href} className="link-item" target="_blank" rel="noopener noreferrer">
                <div className="d">{r.onde}</div>
                <div className="n">{r.titulo}</div>
                <div className="d">{r.trecho}</div>
              </a>
            ) : (
              <Link key={i} href={r.href} className="link-item">
                <div className="d">{r.onde}</div>
                <div className="n">{r.titulo}</div>
                <div className="d">{r.trecho}</div>
              </Link>
            ),
          )}
        </section>
      )}
    </main>
  );
}
