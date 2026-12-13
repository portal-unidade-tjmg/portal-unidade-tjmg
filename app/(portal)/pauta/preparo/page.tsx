import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { perfil } from "@/lib/papel";
import { seguro } from "@/lib/seguro";
import { hm, longDate } from "@/lib/datas";
import { DIAS_ALERTA, DIAS_ANTES, getAudienciasPreparo, resumoPreparo } from "@/lib/preparo";
import { CartaoPreparo } from "@/components/CartaoPreparo";
import { nomesEquipe } from "@/lib/tarefas";
import { Vazio } from "@/components/Vazio";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Preparo das audiências" };
export const dynamic = "force-dynamic";

const FILTROS = { abertas: "A conferir", minhas: "Minhas", sem: "Sem responsável", risco: "Em risco", todas: "Todas" } as const;
type Filtro = keyof typeof FILTROS;

export default async function Preparo({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const user = await requireUser();
  const eu = await perfil(user);
  const [dados, sp, equipeT] = await Promise.all([
    seguro(getAudienciasPreparo()),
    searchParams,
    eu.magistrado ? seguro(nomesEquipe()) : Promise.resolve(null),
  ]);
  const equipe = equipeT || [];
  const filtro: Filtro = sp.ver && sp.ver in FILTROS ? (sp.ver as Filtro) : "abertas";
  const lista = dados?.lista || [];
  const r = resumoPreparo(lista);
  const vis = lista.filter((x) => {
    if (filtro === "abertas") return x.prep.situacao !== "pronta";
    if (filtro === "minhas") return x.prep.responsavel === eu.nome;
    if (filtro === "sem") return !x.prep.responsavel && x.prep.situacao !== "pronta";
    if (filtro === "risco") return x.prep.situacao === "risco" || x.alerta;
    return true;
  });
  const dias = [...new Set(vis.map((x) => x.dia))];

  return (
    <main className="pagina">
      <div className="cabeca">
        <div>
          <TituloPagina etq="Pauta" a="Preparo" b="das audiências." />
          <p className="sub">
            As audiências dos próximos {DIAS_ANTES} dias entram aqui sozinhas. Quem vai conferir assume, marca o checklist e cadastra os participantes.
            A {DIAS_ALERTA} dias da data, a que não estiver pronta fica em vermelho e a chefia recebe um e-mail.
          </p>
        </div>
        <Link href="/pauta" className="btn btn-linha">Ver a pauta</Link>
      </div>

      <ul className="mag-resumo prep-resumo">
        <li><Link href="?ver=abertas"><b className="tn">{r.total - r.prontas}</b> a conferir</Link></li>
        <li><Link href="?ver=sem" className={r.semResp ? "alerta" : ""}><b className="tn">{r.semResp}</b> sem responsável</Link></li>
        <li><Link href="?ver=risco" className={r.alerta + r.risco ? "alerta" : ""}><b className="tn">{r.alerta}</b> a {DIAS_ALERTA} dias ou menos sem estar prontas</Link></li>
        <li><Link href="?ver=todas"><b className="tn">{r.prontas}</b> prontas</Link></li>
      </ul>

      <nav className="filtro" aria-label="Mostrar">
        {(Object.keys(FILTROS) as Filtro[]).map((f) => (
          <Link key={f} href={`?ver=${f}`} aria-current={f === filtro ? "true" : undefined}>{FILTROS[f]}</Link>
        ))}
      </nav>

      <section aria-label="Audiências">
        {!dados && <Vazio tom="erro">Não foi possível ler a pauta agora. Tente de novo em alguns minutos.</Vazio>}
        {dados && vis.length === 0 && (
          <Vazio tom="ok">{filtro === "abertas" ? `Todas as audiências dos próximos ${DIAS_ANTES} dias estão prontas.` : "Nenhuma audiência neste filtro."}</Vazio>
        )}
        {dias.map((d) => (
          <div key={d} className="prep-dia">
            <h2 className="sec">{longDate(d)}</h2>
            {vis.filter((x) => x.dia === d).map((x) => (
              <CartaoPreparo
                key={x.aud.id}
                base={{ id: x.aud.id, data: `${d} ${hm(x.aud.start)}`, titulo: x.aud.title, processo: x.aud.proc || "" }}
                quando={hm(x.aud.start)}
                diasFaltam={x.diasFaltam}
                alerta={x.alerta}
                prep={x.prep}
                eu={eu.nome}
                podeForcar={eu.magistrado || eu.chefia}
                magistrado={eu.magistrado}
                equipe={equipe}
              />
            ))}
          </div>
        ))}
      </section>
    </main>
  );
}
