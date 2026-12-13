import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import Link from "next/link";
import { CIVEL, CRIMINAL, ORIENTACOES_VALIDADAS, REGRAS_GERAIS } from "@/lib/conteudo";
import { Diretrizes } from "@/components/Diretrizes";
import { recente } from "@/components/Cartoes";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Orientações" };

const FILTROS = [
  { id: "todas", nome: "Todas" },
  { id: "crime", nome: "Criminal" },
  { id: "civel", nome: "Cível" },
];

export default async function Orientacoes({ searchParams }: { searchParams: Promise<{ area?: string }> }) {
  await requireUser();
  const area = (await searchParams).area || "todas";
  const verCrime = area !== "civel";
  const verCivel = area !== "crime";
  const lista = [...(verCrime ? CRIMINAL : []), ...(verCivel ? CIVEL : [])];
  const novas = lista.filter((d) => recente(d.atualizado)).length;

  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Orientações" a="Como fazemos" b="na unidade." />
        <p className="sub">O que a Secretaria faz por conta própria, por ato ordinatório, e o que deve ir concluso ao juiz.</p>
      </div>
      {!ORIENTACOES_VALIDADAS && (
        <div className="aviso-validacao" role="note">
          Versão inicial, pendente de validação do juiz. As orientações abaixo vêm das rotinas já usadas no gabinete. Até a validação, em caso de dúvida, consulte o gabinete.
        </div>
      )}
      <section aria-labelledby="gerais">
        <h2 id="gerais" className="sec" style={{ marginBottom: 12 }}>Regras gerais</h2>
        <ul className="lista-regras">
          {REGRAS_GERAIS.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>

      <div className="filtro-barra">
        <p className="contador tn">
          <b>{lista.length} orientações</b>
          {novas > 0 ? `, ${novas} atualizada${novas === 1 ? "" : "s"} nos últimos 30 dias` : ""}
        </p>
        <nav className="filtro" aria-label="Filtrar por área">
          {FILTROS.map((f) => (
            <Link key={f.id} href={f.id === "todas" ? "/orientacoes" : `/orientacoes?area=${f.id}`} aria-current={area === f.id ? "true" : undefined}>
              {f.nome}
            </Link>
          ))}
        </nav>
      </div>

      <div className={verCrime && verCivel ? "dois" : ""}>
        {verCrime && (
          <section aria-labelledby="crim">
            <div className="regua"><h2 id="crim" className="sec">Criminal</h2></div>
            <Diretrizes itens={CRIMINAL} />
          </section>
        )}
        {verCivel && (
          <section aria-labelledby="civ">
            <div className="regua"><h2 id="civ" className="sec">Cível</h2></div>
            <Diretrizes itens={CIVEL} />
          </section>
        )}
      </div>
    </main>
  );
}
