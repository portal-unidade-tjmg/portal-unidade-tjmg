import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import { SISTEMAS } from "@/lib/conteudo";
import { Cartoes } from "@/components/Cartoes";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Sistemas" };

export default async function Sistemas() {
  await requireUser();
  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Sistemas" a="Sistemas" b="que usamos." />
        <p className="sub">Todos abrem em outra aba.</p>
      </div>
      {SISTEMAS.map((g) => (
        <section key={g.grupo} aria-label={g.grupo}>
          <div className="regua"><h2 className="sec">{g.grupo}</h2></div>
          <Cartoes
            itens={g.links.map((l) => ({
              chave: l.url,
              sigla: l.sigla || l.nome,
              nome: l.nome,
              desc: l.desc,
              url: l.url,
              destaque: l.destaque,
            }))}
          />
        </section>
      ))}
    </main>
  );
}
