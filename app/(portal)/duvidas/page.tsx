import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import Link from "next/link";
import { DUVIDAS } from "@/lib/conteudo";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Dúvidas" };

export default async function Duvidas() {
  await requireUser();
  return (
    <main className="pagina estreita">
      <div>
        <TituloPagina etq="Dúvidas" a="Perguntas" b="de todo dia." />
        <p className="sub">
          Respostas curtas para as perguntas que mais aparecem. Os detalhes estão em <Link href="/orientacoes">Orientações</Link>.
        </p>
      </div>
      {DUVIDAS.map((g) => (
        <section key={g.grupo} aria-label={g.grupo}>
          <div className="regua"><h2 className="sec">{g.grupo}</h2></div>
          {g.itens.map((q) => (
            <details className="diretriz" key={q.p}>
              <summary style={{ gridTemplateColumns: "1fr 20px" }}>
                <span>{q.p}</span>
              </summary>
              <div className="corpo" style={{ paddingLeft: 0 }}>{q.r}</div>
            </details>
          ))}
        </section>
      ))}
      <p className="muted" style={{ fontSize: 14 }}>
        Sua dúvida não está aqui? Fale com o gabinete. As perguntas que se repetem entram nesta página.
      </p>
    </main>
  );
}
