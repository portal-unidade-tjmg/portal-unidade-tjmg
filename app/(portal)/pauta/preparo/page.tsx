import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { perfil } from "@/lib/papel";
import { seguro } from "@/lib/seguro";
import { hm, longDate, ymd } from "@/lib/datas";
import { DIAS_ALERTA, DIAS_ANTES, doSetor, getAudienciasPreparo, resumoPreparo, setorDe } from "@/lib/preparo";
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
  const [dados, sp, equipeT, setor] = await Promise.all([
    seguro(getAudienciasPreparo()),
    searchParams,
    eu.magistrado ? seguro(nomesEquipe()) : Promise.resolve(null),
    eu.magistrado ? Promise.resolve("Juiz") : setorDe(user.email, eu.nome),
  ]);
  const hoje = ymd();
  const leitura = eu.visitante;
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
            As audiências da unidade dos próximos {DIAS_ANTES} dias (agenda do gabinete) entram aqui sozinhas, cada uma com a régua de marcos, da triagem
            45 dias antes à audiência, e a checklist pela ordem do trabalho. O perfil da audiência dispensa sozinho o que não se aplica. Qualquer pessoa
            da equipe marca um item como feito; “não se aplica”, só quem é do setor da tarefa. Cada marcação guarda quem marcou e quando.
            Marco atrasado ou audiência a {DIAS_ALERTA} dias sem estar pronta fica em vermelho.
          </p>
        </div>
        <Link href="/pauta" className="btn btn-linha">Ver a pauta</Link>
      </div>

      <ul className="mag-resumo prep-resumo">
        <li><Link href="?ver=abertas"><b className="tn">{r.total - r.prontas}</b> a conferir</Link></li>
        <li><Link href="?ver=sem" className={r.semResp ? "alerta" : ""}><b className="tn">{r.semResp}</b> sem responsável</Link></li>
        <li><Link href="?ver=risco" className={r.alerta + r.risco ? "alerta" : ""}><b className="tn">{r.alerta}</b> em risco (marco atrasado ou a {DIAS_ALERTA} dias)</Link></li>
        <li><Link href="?ver=abertas"><b className="tn">{r.marcosHoje}</b> marco{r.marcosHoje === 1 ? "" : "s"} vencendo hoje</Link></li>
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
                base={{ id: x.aud.id, data: `${d} ${hm(x.aud.start)}`, titulo: x.aud.title, processo: x.aud.proc || "", crime: x.crime }}
                quando={hm(x.aud.start)}
                dia={d}
                hoje={hoje}
                podeNa={{ Secretaria: !leitura && (eu.magistrado || doSetor(setor, "Secretaria", x.crime)), Gabinete: !leitura && (eu.magistrado || doSetor(setor, "Gabinete", x.crime)) }}
                podePerfil={!leitura && (eu.magistrado || doSetor(setor, "Secretaria", x.crime))}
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
