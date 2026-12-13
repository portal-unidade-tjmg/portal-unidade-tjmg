import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { paineisProdutividade, perfil } from "@/lib/papel";
import { monthName, ymd } from "@/lib/datas";
import { Vazio } from "@/components/Vazio";
import { getProdutividadeGabinete, planilhaGabinete, TIPOS, type Mes } from "@/lib/produtividade";
import { getMovimento, recortar, type ColMes, type Item as ItemMov, type Movimento as Mov } from "@/lib/movimento";
import { curto, getFichas, semAcento } from "@/lib/pessoas";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Produtividade" };
export const dynamic = "force-dynamic";

type Painel = "gabinete" | "secretaria" | "oficiais" | "movimento";
const NOMES: Record<Painel, string> = { gabinete: "Gabinete", secretaria: "Secretaria", oficiais: "Oficiais de justiça", movimento: "Movimento do portal" };
const QUEM: Record<Painel, string> = {
  gabinete: "o juiz e a assessoria",
  secretaria: "o juiz, a Chefe de Secretaria e o assessor do juiz",
  oficiais: "o juiz, a Chefe de Contadoria e o assessor do juiz",
  movimento: "o juiz, as chefias e o assessor do juiz",
};

/** Cores por tipo (paleta conferida para daltonismo e contraste) e rampa do mapa de calor. */
const COR: Record<string, string> = { "Decisão": "#1F8A5F", "Despacho": "#5B7FD1", "Sentença": "#C2702C", "Outros": "#A59E92", "Sem tipo": "#D6CFC2" };
const PARTES = ["#1F8A5F", "#5B7FD1", "#C2702C", "#A59E92"];
const RAMPA = ["#EAF3EE", "#C3DFCF", "#86BE9F", "#3F9670", "#1B6A49"];
const TIPOS_TODOS = [...TIPOS, "Outros", "Sem tipo"] as const;

const fmt = (n: number) => n.toLocaleString("pt-BR");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const curtoMes = (m: number) => monthName(m).slice(0, 3);

function somar(lista: Record<string, number>[]) {
  const out: Record<string, number> = {};
  for (const o of lista) for (const [k, v] of Object.entries(o)) out[k] = (out[k] || 0) + v;
  return out;
}

/** Dias úteis (seg. a sex.) do dia 1 até hoje no mês corrente. */
function diasUteisAteHoje() {
  const [a, m, d] = ymd().split("-").map(Number);
  let n = 0;
  for (let i = 1; i <= d; i++) { const w = new Date(Date.UTC(a, m - 1, i)).getUTCDay(); if (w > 0 && w < 6) n++; }
  return n;
}

function Spark({ valores }: { valores: number[] }) {
  if (valores.length < 2) return <span className="pv-spark" />;
  const mx = Math.max(...valores), mn = Math.min(...valores), amp = mx - mn || 1;
  const pts = valores.map((v, i) => [(i * 200) / (valores.length - 1), 30 - ((v - mn) / amp) * 26]);
  const [ux, uy] = pts[pts.length - 1];
  return (
    <svg viewBox="0 0 200 34" width="100%" height="34" aria-hidden="true" className="pv-spark">
      <polyline points={pts.map((p) => p.map((x) => x.toFixed(1)).join(",")).join(" ")} fill="none" stroke="#1F8A5F" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={ux} cy={uy} r="3.5" fill="#1F8A5F" />
    </svg>
  );
}

/** Barra de proporção (tipo, sistema, justiça): os 3 maiores e "Outros". */
function Proporcao({ titulo, dados }: { titulo: string; dados: Record<string, number> }) {
  const ord = Object.entries(dados).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const top = ord.slice(0, 3);
  const resto = ord.slice(3).reduce((a, [, v]) => a + v, 0);
  const partes: [string, number][] = resto ? [...top, ["Outros", resto]] : top;
  const total = partes.reduce((a, [, v]) => a + v, 0);
  return (
    <div className="pv-prop">
      <div className="pv-prop-cab"><b>{titulo}</b><span>{fmt(total)} minutas</span></div>
      <div className="pv-prop-barra" role="img" aria-label={`${titulo}: ${partes.map(([k, v]) => `${k} ${fmt(v)}`).join(", ")}`}>
        {partes.map(([k, v], i) => <span key={k} title={`${k}: ${fmt(v)} (${pct(v, total)}%)`} style={{ flex: v, background: PARTES[i] }} />)}
      </div>
      <div className="pv-legenda">
        {partes.map(([k, v], i) => <span key={k}><i style={{ background: PARTES[i] }} />{k} <b>{pct(v, total)}%</b> <small>({fmt(v)})</small></span>)}
      </div>
    </div>
  );
}

function Gabinete({ meses, sel, ano, geradoEm, duplicadas, avisos, gabinete, planilha }: {
  meses: Mes[]; sel: Mes | null; ano: boolean; geradoEm: string; duplicadas: number; avisos: string[]; gabinete: string[]; planilha: string;
}) {
  const ult = meses[meses.length - 1];
  const total = meses.reduce((a, m) => a + m.total, 0);
  const completos = meses.slice(0, -1);
  const media = completos.length ? Math.round(completos.reduce((a, m) => a + m.total, 0) / completos.length) : 0;
  const tipoAno = somar(meses.map((m) => m.tipo));
  const pico = meses.reduce((a, m) => ((m.tipo["Sentença"] || 0) > (a.tipo["Sentença"] || 0) ? m : a), meses[0]);
  const ref = sel || ult;
  const iRef = meses.indexOf(ref);
  const antRef = iRef > 0 ? meses[iRef - 1] : null;
  const correnteParcial = ult.mes === Number(ymd().slice(5, 7));
  const refParcial = ref === ult && correnteParcial;
  const delta = antRef && !refParcial ? Math.round(((ref.total - antRef.total) / (antRef.total || 1)) * 100) : null;
  const uteis = diasUteisAteHoje();
  const acum = meses.reduce<number[]>((a, m, i) => [...a, (a[i - 1] || 0) + m.total], []);

  // Período escolhido (mês ou ano inteiro)
  const per = ano ? null : ref;
  const rotPer = ano ? "ano inteiro" : `${monthName(ref.mes).toLowerCase()}${refParcial ? " (até hoje)" : ""}`;
  const tipoPer = per ? per.tipo : tipoAno;
  const sisPer = per ? per.sis : somar(meses.map((m) => m.sis));
  const justPer = per ? per.just : somar(meses.map((m) => m.just));

  // Pessoas: quem lançou minuta + equipe do gabinete (mesmo com zero). Ninguém mais.
  const nomesPlanilha = [...new Set(meses.flatMap((m) => Object.keys(m.resp)))].filter((n) => n !== "Sem responsável");
  const casa = (a: string, b: string) => { const x = semAcento(a), y = semAcento(b); return x === y || x.split(" ")[0] === y || y.split(" ")[0] === x; };
  const semMinuta = gabinete.filter((g) => !nomesPlanilha.some((n) => casa(n, g)));
  const pessoas = [...nomesPlanilha, ...semMinuta];
  const porPessoa = (p: string, lista: Mes[]) => {
    const o: Record<string, number> = { total: 0 };
    for (const m of lista) { const r = m.resp[p]; if (!r) continue; for (const [k, v] of Object.entries(r)) o[k] = (o[k] || 0) + v; }
    return o;
  };
  const ranking = pessoas
    .map((p) => ({ p, r: porPessoa(p, per ? [per] : meses) }))
    .filter((x) => x.r.total > 0)
    .sort((a, b) => b.r.total - a.r.total);
  const mxRank = ranking[0]?.r.total || 1;
  const calor = pessoas.map((p) => ({ p, v: meses.map((m) => m.resp[p]?.total || 0), t: porPessoa(p, meses).total })).sort((a, b) => b.t - a.t);
  const mxCel = Math.max(1, ...calor.flatMap((c) => c.v));
  const nivel = (v: number) => (v <= 0 ? -1 : Math.min(4, Math.floor((v / mxCel) * 5)));

  const mxMes = Math.max(...meses.map((m) => m.total));
  const semTipo = meses.reduce((a, m) => a + m.semTipo, 0);
  const fora = meses.reduce((a, m) => a + m.foraDoMes, 0);
  const invalida = meses.reduce((a, m) => a + m.dataInvalida, 0);
  const link = (q: string) => `/produtividade?painel=gabinete&${q}`;

  return (
    <>
      <div className="pv-periodo" role="group" aria-label="Período">
        {meses.map((m) => (
          <Link key={m.mes} href={link(`mes=${m.mes}`)} className={!ano && m === ref ? "ativo" : ""} aria-current={!ano && m === ref ? "true" : undefined}>{curtoMes(m.mes)}</Link>
        ))}
        <Link href={link("periodo=ano")} className={ano ? "ativo" : ""} aria-current={ano ? "true" : undefined}>Ano inteiro</Link>
      </div>

      <ul className="pv-kpis">
        <li>
          <span>{monthName(ref.mes)}{refParcial ? " (até hoje)" : ""}</span>
          <div><b className="tn">{fmt(ref.total)}</b>{delta !== null && <em className={delta >= 0 ? "sobe" : "desce"}>{delta >= 0 ? "+" : ""}{delta}% sobre {monthName(antRef!.mes).toLowerCase()}</em>}</div>
          <Spark valores={meses.slice(0, iRef + 1).map((m) => m.total)} />
          <small>{refParcial && uteis ? `ritmo de ${fmt(Math.round(ref.total / uteis))} por dia útil (${uteis} dias úteis)` : `${fmt(ref.tipo["Sentença"] || 0)} sentenças no mês`}</small>
        </li>
        <li>
          <span>Total no ano</span>
          <div><b className="tn">{fmt(total)}</b><em>desde {monthName(meses[0].mes).toLowerCase()}</em></div>
          <Spark valores={acum} />
          <small>média de {fmt(media)} por mês completo</small>
        </li>
        <li>
          <span>Sentenças no ano</span>
          <div><b className="tn">{fmt(tipoAno["Sentença"] || 0)}</b><em>{pct(tipoAno["Sentença"] || 0, total)}% das minutas</em></div>
          <Spark valores={meses.map((m) => m.tipo["Sentença"] || 0)} />
          <small>pico em {monthName(pico.mes).toLowerCase()} ({fmt(pico.tipo["Sentença"] || 0)})</small>
        </li>
        <li>
          <span>Decisões no ano</span>
          <div><b className="tn">{fmt(tipoAno["Decisão"] || 0)}</b><em>{pct(tipoAno["Decisão"] || 0, total)}% das minutas</em></div>
          <Spark valores={meses.map((m) => m.tipo["Decisão"] || 0)} />
          <small>{fmt(tipoAno["Despacho"] || 0)} despachos no ano</small>
        </li>
      </ul>

      <section className="painel pv-sec" aria-labelledby="pv-mes">
        <div className="pv-cab">
          <h2 id="pv-mes">Minutas por mês</h2>
          <div className="pv-legenda">{TIPOS.map((t) => <span key={t}><i style={{ background: COR[t] }} />{t}</span>)}<span><i style={{ background: COR["Outros"] }} />Outros e sem tipo</span></div>
        </div>
        <div className="pv-colunas" role="img" aria-label="Minutas por mês, empilhadas por tipo de documento">
          {meses.map((m) => {
            const outros = (m.tipo["Outros"] || 0) + (m.tipo["Sem tipo"] || 0);
            return (
              <Link key={m.mes} href={link(`mes=${m.mes}`)} className={`pv-col${!ano && m === ref ? " sel" : ""}`}
                title={`${monthName(m.mes)}: ${fmt(m.total)} minutas · ${TIPOS.map((t) => `${fmt(m.tipo[t] || 0)} ${t.toLowerCase()}`).join(", ")}${outros ? `, ${outros} outros/sem tipo` : ""}`}>
                <span className="pv-area"><span className="pv-col-total tn">{fmt(m.total)}</span><span className="pv-pilha" style={{ height: `${Math.max(2, Math.round((m.total / mxMes) * 100))}%` }}>
                  {outros > 0 && <span style={{ flex: outros, background: COR["Outros"] }} />}
                  {[...TIPOS].reverse().map((t) => (m.tipo[t] ? <span key={t} style={{ flex: m.tipo[t], background: COR[t] }} /> : null))}
                </span></span>
                <span className="pv-col-mes">{curtoMes(m.mes)}</span>
              </Link>
            );
          })}
        </div>
        <details className="pv-tabela">
          <summary>Ver em tabela</summary>
          <div className="tabela-rolar">
            <table className="tabela prod-tab">
              <thead><tr><th scope="col">Mês</th>{TIPOS.map((t) => <th key={t} scope="col" className="num">{t}</th>)}<th scope="col" className="num">Outros / sem tipo</th><th scope="col" className="num">Total</th></tr></thead>
              <tbody>
                {meses.map((m) => (
                  <tr key={m.aba}><th scope="row">{monthName(m.mes)}</th>{TIPOS.map((t) => <td key={t} className="num tn">{fmt(m.tipo[t] || 0)}</td>)}<td className="num tn">{fmt((m.tipo["Outros"] || 0) + (m.tipo["Sem tipo"] || 0))}</td><td className="num tn"><b>{fmt(m.total)}</b></td></tr>
                ))}
              </tbody>
              <tfoot><tr><th scope="row">Total</th>{TIPOS.map((t) => <td key={t} className="num tn">{fmt(tipoAno[t] || 0)}</td>)}<td className="num tn">{fmt((tipoAno["Outros"] || 0) + (tipoAno["Sem tipo"] || 0))}</td><td className="num tn"><b>{fmt(total)}</b></td></tr></tfoot>
            </table>
          </div>
        </details>
      </section>

      <div className="pv-dupla">
        <section className="painel pv-sec" aria-labelledby="pv-comp">
          <div className="pv-cab"><h2 id="pv-comp">Composição · {rotPer}</h2></div>
          <Proporcao titulo="Tipo de documento" dados={tipoPer} />
          <Proporcao titulo="Sistema" dados={sisPer} />
          <Proporcao titulo="Justiça" dados={justPer} />
        </section>

        <section className="painel pv-sec" aria-labelledby="pv-rank">
          <div className="pv-cab"><h2 id="pv-rank">Por servidor · {rotPer}</h2></div>
          {ranking.length === 0 && <Vazio>Nenhuma minuta no período.</Vazio>}
          <ul className="pv-rank">
            {ranking.map(({ p, r }) => (
              <li key={p} title={`${p}: ${fmt(r.total)} minutas · ${TIPOS.map((t) => `${fmt(r[t] || 0)} ${t.toLowerCase()}`).join(", ")}`}>
                <span className="pv-rank-nome">{p}</span>
                <span className="pv-rank-trilho">
                  <span className="pv-rank-barra" style={{ width: `${Math.max(3, Math.round((r.total / mxRank) * 100))}%` }}>
                    {TIPOS_TODOS.map((t) => (r[t] ? <span key={t} style={{ flex: r[t], background: COR[t] }} /> : null))}
                  </span>
                </span>
                <b className="tn">{fmt(r.total)}</b>
              </li>
            ))}
          </ul>
          <details className="pv-tabela">
            <summary>Ver em tabela</summary>
            <div className="tabela-rolar">
              <table className="tabela prod-tab">
                <thead><tr><th scope="col">Servidor</th>{TIPOS.map((t) => <th key={t} scope="col" className="num">{t}</th>)}<th scope="col" className="num">Total</th></tr></thead>
                <tbody>
                  {ranking.map(({ p, r }) => <tr key={p}><th scope="row">{p}</th>{TIPOS.map((t) => <td key={t} className="num tn">{fmt(r[t] || 0)}</td>)}<td className="num tn"><b>{fmt(r.total)}</b></td></tr>)}
                </tbody>
                <tfoot><tr><th scope="row">Total</th>{TIPOS.map((t) => <td key={t} className="num tn">{fmt(tipoPer[t] || 0)}</td>)}<td className="num tn"><b>{fmt(per ? per.total : total)}</b></td></tr></tfoot>
              </table>
            </div>
          </details>
        </section>
      </div>

      <section className="painel pv-sec" aria-labelledby="pv-calor">
        <div className="pv-cab">
          <h2 id="pv-calor">Mapa de calor · servidor × mês <small>equipe do gabinete e quem lançou minuta</small></h2>
          <div className="pv-escala" aria-hidden="true">menos{RAMPA.map((c) => <i key={c} style={{ background: c }} />)}mais</div>
        </div>
        <div className="tabela-rolar">
          <table className="pv-calor">
            <thead><tr><th scope="col">Servidor</th>{meses.map((m) => <th key={m.mes} scope="col">{curtoMes(m.mes)}</th>)}<th scope="col">Ano</th></tr></thead>
            <tbody>
              {calor.map((c) => (
                <tr key={c.p}>
                  <th scope="row">{c.p}</th>
                  {c.v.map((v, i) => {
                    const n = nivel(v);
                    return <td key={i} title={`${c.p} · ${monthName(meses[i].mes)}: ${fmt(v)}`} style={{ background: n < 0 ? "#F7F5F0" : RAMPA[n], color: n >= 3 ? "#fff" : "#1F1E1C" }}>{v ? fmt(v) : ""}</td>;
                  })}
                  <td className="pv-calor-tot tn">{fmt(c.t)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="painel pv-sec" aria-labelledby="pv-conf">
        <div className="pv-chips">
          <b id="pv-conf">Conferência dos dados</b>
          {semTipo > 0 && <span className="pv-chip">{fmt(semTipo)} sem tipo de documento</span>}
          {fora > 0 && <span className="pv-chip">{fmt(fora)} com data de outro mês</span>}
          {invalida > 0 && <span className="pv-chip">{fmt(invalida)} sem data ou com data errada</span>}
          {duplicadas > 0 && <span className="pv-chip">{fmt(duplicadas)} linhas repetidas</span>}
          {avisos.map((a) => <span key={a} className="pv-chip cinza">{a}</span>)}
          {!semTipo && !fora && !invalida && !duplicadas && !avisos.length && <span className="pv-chip ok">Nada a conferir</span>}
        </div>
        <details className="pv-tabela">
          <summary>Ver por mês</summary>
          <ul className="prod-conf">
            {meses.filter((m) => m.semTipo || m.foraDoMes || m.dataInvalida).map((m) => (
              <li key={m.aba}><b>{monthName(m.mes)}:</b> {[m.semTipo && `${m.semTipo} sem tipo`, m.foraDoMes && `${m.foraDoMes} com data de outro mês`, m.dataInvalida && `${m.dataInvalida} sem data ou com data errada`].filter(Boolean).join("; ")}.</li>
            ))}
          </ul>
        </details>
        <p className="muted prod-fonte">
          Os números saem das próprias linhas da planilha. Fonte: <a href={planilha} target="_blank" rel="noreferrer">planilha de produtividade do gabinete</a> · lido em {geradoEm} (atualiza a cada 10 minutos).
        </p>
      </section>
    </>
  );
}

/** Movimento do portal: OAB, assinaturas, audiências e providências. Cada número abre os pedidos que o compõem. */
function MovimentoPainel({ mv, rec, ver, proc, magistrado }: { mv: Mov; rec: { titulo: string; itens: ItemMov[] } | null; ver: string; proc: string; magistrado: boolean }) {
  const meses = mv.meses;
  const ult = meses[meses.length - 1];
  const soma = (f: (m: (typeof meses)[number]) => number) => meses.reduce((a, m) => a + f(m), 0);
  const oabMes = ult ? ult.oabIndicacoes + ult.oabAvulsos + ult.despachos : 0;
  const href = (v: string) => `/produtividade?painel=movimento&ver=${encodeURIComponent(v)}#mv-lista`;
  /** Número que abre a lista; zero fica sem link. */
  const N = ({ v, n, forte = false }: { v: string; n: number; forte?: boolean }) =>
    n > 0 ? <Link className={`mv-n${ver === v ? " ativo" : ""}`} href={href(v)} title="Ver os pedidos">{forte ? <b>{fmt(n)}</b> : fmt(n)}</Link> : <span className="mv-zero">{fmt(n)}</span>;
  const colunas: [ColMes, string, string][] = [
    ["oabIndicacoes", "Indicações da OAB", "formulário mensal"],
    ["oabAvulsos", "Pedidos avulsos", "área de despacho"],
    ["despachos", "Despachos marcados", "com advogados"],
    ["assPedidas", "Assinaturas pedidas", "fila do juiz"],
    ["assAssinadas", "Assinadas", "pelo juiz"],
    ["audProntas", "Audiências prontas", "conferência feita"],
    ["provCriadas", "Prov. criadas", ""],
    ["provCumpridas", "Prov. cumpridas", ""],
  ];
  const mxPessoa = mv.pessoas[0]?.total || 1;
  const exportar = `/produtividade/exportar?${rec ? (proc ? `proc=${encodeURIComponent(proc)}` : `ver=${encodeURIComponent(ver)}`) : "tudo=1"}`;
  return (
    <>
      <form className="mv-busca" action="/produtividade" method="get" role="search">
        <input type="hidden" name="painel" value="movimento" />
        <label className="mv-busca-campo">
          <span className="rot">Buscar por processo</span>
          <input className="ent" name="proc" defaultValue={proc} placeholder="Número do processo (com ou sem pontos)" inputMode="numeric" />
        </label>
        <button type="submit" className="btn btn-principal">Ver tudo do processo</button>
        <a className="btn btn-linha" href={exportar}>Baixar planilha{rec ? " deste recorte" : " do ano"}</a>
      </form>

      {rec && (
        <section className="painel pv-sec mv-lista" id="mv-lista" aria-labelledby="mv-lista-t">
          <div className="pv-cab">
            <h2 id="mv-lista-t">{rec.titulo} <small>{fmt(rec.itens.length)} pedido{rec.itens.length === 1 ? "" : "s"}</small></h2>
            <Link href="/produtividade?painel=movimento" className="mv-fechar">Fechar ✕</Link>
          </div>
          {rec.itens.length === 0 && <Vazio>{proc ? "Nenhum registro deste processo nos históricos do portal neste ano." : "Nenhum pedido neste recorte."}</Vazio>}
          {rec.itens.length > 0 && (
            <div className="tabela-rolar">
              <table className="tabela prod-tab mv-tab">
                <thead><tr><th scope="col">Pedido em</th><th scope="col">Tipo</th><th scope="col">Processo</th><th scope="col">Quem pediu</th><th scope="col">Quem atendeu</th><th scope="col">Situação</th><th scope="col">Concluído em</th><th scope="col" className="num">Dias</th></tr></thead>
                <tbody>
                  {rec.itens.slice(0, 300).map((i, k) => (
                    <tr key={k}>
                      <td className="tn">{i.quando}</td>
                      <td><span className={`mv-tipo t-${i.tipo.split(" ")[0].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()}`}>{i.tipo}</span>{i.resumo ? <small className="mv-resumo">{i.resumo}</small> : null}</td>
                      <td className="tn">{i.processo || "—"}</td>
                      <td>{i.quem || "—"}{i.oab ? <small className="mv-resumo">OAB {i.oab}</small> : null}</td>
                      <td>{i.atendeu || "—"}</td>
                      <td><span className={`mv-sit s-${/finaliz|cumprid|assinad|pront|realiz/i.test(i.situacao) ? "ok" : /cancel/i.test(i.situacao) ? "fora" : "aberto"}`}>{i.situacao || "—"}</span></td>
                      <td className="tn">{i.concluidoEm || "—"}</td>
                      <td className="num tn">{i.dias === null ? "—" : fmt(i.dias)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {rec.itens.length > 300 && <p className="muted prod-fonte">Mostrando os 300 mais recentes. A planilha baixada traz todos.</p>}
        </section>
      )}

      <ul className="pv-kpis">
        <li>
          <span>OAB em {ult ? monthName(ult.mes).toLowerCase() : "—"}</span>
          <div><b className="tn">{fmt(oabMes)}</b><em>pedidos de toda espécie</em></div>
          <Spark valores={meses.map((m) => m.oabIndicacoes + m.oabAvulsos + m.despachos)} />
          <small>{ult ? `${fmt(ult.oabIndicacoes)} indicações · ${fmt(ult.oabAvulsos)} avulsos · ${fmt(ult.despachos)} despachos` : "sem registros ainda"}</small>
        </li>
        <li>
          <span>Assinaturas em {ult ? monthName(ult.mes).toLowerCase() : "—"}</span>
          <div><b className="tn">{fmt(ult?.assPedidas || 0)}</b><em>{fmt(ult?.assAssinadas || 0)} assinadas</em></div>
          <Spark valores={meses.map((m) => m.assPedidas)} />
          <small>{fmt(soma((m) => m.assPedidas))} pedidas e {fmt(soma((m) => m.assAssinadas))} assinadas no ano</small>
        </li>
        <li>
          <span>Audiências preparadas</span>
          <div><b className="tn">{fmt(soma((m) => m.audProntas))}</b><em>no ano</em></div>
          <Spark valores={meses.map((m) => m.audProntas)} />
          <small>{fmt(ult?.audProntas || 0)} em {ult ? monthName(ult.mes).toLowerCase() : "—"}</small>
        </li>
        <li>
          <span>Providências em {ult ? monthName(ult.mes).toLowerCase() : "—"}</span>
          <div><b className="tn">{fmt(ult?.provCriadas || 0)}</b><em>{fmt(ult?.provCumpridas || 0)} cumpridas</em></div>
          <Spark valores={meses.map((m) => m.provCriadas)} />
          <small>{fmt(soma((m) => m.provCriadas))} criadas e {fmt(soma((m) => m.provCumpridas))} cumpridas no ano</small>
        </li>
      </ul>

      <section className="painel pv-sec" aria-labelledby="mv-mes">
        <div className="pv-cab"><h2 id="mv-mes">Movimento por mês <small>clique num número para ver os pedidos</small></h2></div>
        {meses.length === 0 && <Vazio>Os históricos ainda não têm registros neste ano.</Vazio>}
        {meses.length > 0 && (
          <div className="tabela-rolar">
            <table className="tabela prod-tab">
              <thead><tr><th scope="col">Mês</th>{colunas.map(([c, t, s]) => <th key={c} scope="col" className="num">{t}{s ? <small style={{ display: "block", fontWeight: 400 }}>{s}</small> : null}</th>)}</tr></thead>
              <tbody>
                {meses.map((m) => (
                  <tr key={m.mes}>
                    <th scope="row">{monthName(m.mes)}</th>
                    {colunas.map(([c]) => <td key={c} className="num tn"><N v={`m.${m.mes}.${c}`} n={m[c]} /></td>)}
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th scope="row">Total</th>{colunas.map(([c]) => <td key={c} className="num tn"><N v={`c.${c}`} n={soma((m) => m[c])} forte /></td>)}</tr></tfoot>
            </table>
          </div>
        )}
      </section>

      <div className="pv-dupla">
        <section className="painel pv-sec" aria-labelledby="mv-adv">
          <div className="pv-cab"><h2 id="mv-adv">Advocacia · quem mais pediu no ano</h2></div>
          {mv.advogados.length === 0 && <Vazio>Nenhum pedido da advocacia registrado ainda.</Vazio>}
          {mv.advogados.length > 0 && (
            <div className="tabela-rolar">
              <table className="tabela prod-tab">
                <thead><tr><th scope="col">Advogado(a)</th><th scope="col" className="num">Indicações</th><th scope="col" className="num">Avulsos</th><th scope="col" className="num">Despachos</th><th scope="col" className="num">Total</th></tr></thead>
                <tbody>
                  {mv.advogados.map((a) => {
                    const k = encodeURIComponent(a.chave);
                    return (
                      <tr key={a.chave}>
                        <th scope="row">{a.nome}{a.oab ? <small style={{ display: "block", fontWeight: 400, color: "var(--slate)" }}>OAB {a.oab}</small> : null}</th>
                        <td className="num tn"><N v={`a.${k}.indicacoes`} n={a.indicacoes} /></td>
                        <td className="num tn"><N v={`a.${k}.avulsos`} n={a.avulsos} /></td>
                        <td className="num tn"><N v={`a.${k}.despachos`} n={a.despachos} /></td>
                        <td className="num tn"><N v={`a.${k}.total`} n={a.total} forte /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted prod-fonte">
            {mv.tempoMedioDias !== null
              ? <>Prioridades concluídas levam, em média, <b>{fmt(mv.tempoMedioDias)} dia{mv.tempoMedioDias === 1 ? "" : "s"}</b> do pedido à conclusão ({fmt(mv.tempoN)} finalizadas na conta; avulso conta do recebimento, indicação mensal do fechamento do envio).</>
              : "Nenhuma prioridade finalizada ainda para medir o tempo até a conclusão."}
            {" "}Despachos cancelados no ano: <N v="c.despCancelados" n={soma((m) => m.despCancelados)} />.
          </p>
        </section>

        <section className="painel pv-sec" aria-labelledby="mv-pedem">
          <div className="pv-cab"><h2 id="mv-pedem">O que a advocacia mais pede</h2></div>
          {mv.pedem.length === 0 && <Vazio>Sem pedidos registrados ainda.</Vazio>}
          <ul className="pv-rank larga">
            {mv.pedem.map(([rotulo, n]) => (
              <li key={rotulo} title={`${rotulo}: ${fmt(n)}`}>
                <span className="pv-rank-nome">{rotulo}</span>
                <span className="pv-rank-trilho">
                  <span className="pv-rank-barra" style={{ width: `${Math.max(3, Math.round((n / (mv.pedem[0]?.[1] || 1)) * 100))}%`, background: "#5B7FD1" }} />
                </span>
                <N v={`p.${encodeURIComponent(rotulo)}`} n={n} forte />
              </li>
            ))}
          </ul>
          <p className="muted prod-fonte">Hipóteses marcadas nas indicações e nos pedidos avulsos, e a modalidade dos despachos marcados.</p>
        </section>
      </div>

      {magistrado && (
        <section className="painel pv-sec" aria-labelledby="mv-serv">
          <div className="pv-cab"><h2 id="mv-serv">Por servidor · ano inteiro <small>visível só para você</small></h2></div>
          {mv.pessoas.length === 0 && <Vazio>Nenhuma interação registrada ainda.</Vazio>}
          {mv.pessoas.length > 0 && (
            <div className="tabela-rolar">
              <table className="tabela prod-tab">
                <thead><tr><th scope="col">Servidor</th><th scope="col" className="num">Assinaturas pedidas</th><th scope="col" className="num">Audiências preparadas</th><th scope="col" className="num">Prov. pedidas</th><th scope="col" className="num">Prov. cumpridas</th><th scope="col" className="num">OAB finalizadas</th><th scope="col" className="num">Interações</th></tr></thead>
                <tbody>
                  {mv.pessoas.map((p) => {
                    const k = encodeURIComponent(p.nome);
                    return (
                      <tr key={p.nome}>
                        <th scope="row">{p.nome}<span className="pv-rank-trilho" style={{ display: "block", marginTop: 4 }}><span className="pv-rank-barra" style={{ width: `${Math.max(3, Math.round((p.total / mxPessoa) * 100))}%`, background: "#1F8A5F" }} /></span></th>
                        <td className="num tn"><N v={`s.${k}.assPedidas`} n={p.assPedidas} /></td>
                        <td className="num tn"><N v={`s.${k}.audProntas`} n={p.audProntas} /></td>
                        <td className="num tn"><N v={`s.${k}.provPedidas`} n={p.provPedidas} /></td>
                        <td className="num tn"><N v={`s.${k}.provCumpridas`} n={p.provCumpridas} /></td>
                        <td className="num tn"><N v={`s.${k}.oabFinalizadas`} n={p.oabFinalizadas} /></td>
                        <td className="num tn"><N v={`s.${k}.total`} n={p.total} forte /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted prod-fonte">Para ler o fluxo, não para comparar pessoas: o volume depende das atribuições de cada um.</p>
        </section>
      )}

      <section className="painel pv-sec" aria-labelledby="mv-fonte">
        <div className="pv-chips">
          <b id="mv-fonte">De onde saem os números</b>
          {mv.avisos.map((a) => <span key={a} className="pv-chip cinza">sem leitura agora: {a}</span>)}
          {!mv.avisos.length && <span className="pv-chip ok">Todas as fontes lidas</span>}
        </div>
        <p className="muted prod-fonte">
          Cada número é a soma dos pedidos que o compõem — clique nele para conferir. Tudo sai dos históricos que o próprio portal grava:
          indicações do formulário mensal da OAB, pedidos avulsos da área de despacho, despachos com advogados (aba "Despachos marcados"),
          fila e histórico de assinaturas, conferências do preparo das audiências e as providências com o seu histórico. Lido em {mv.geradoEm}.
        </p>
      </section>
    </>
  );
}

export default async function Produtividade({ searchParams }: { searchParams: Promise<{ painel?: string; mes?: string; periodo?: string; ver?: string; proc?: string }> }) {
  const u = await requireUser();
  const pode = await paineisProdutividade(u);
  const algum = pode.gabinete || pode.secretaria || pode.oficiais;
  const permitidos = (Object.keys(NOMES) as Painel[]).filter((p) => (p === "movimento" ? algum : pode[p]));
  if (!permitidos.length) {
    return (
      <main className="pagina">
        <TituloPagina etq="Produtividade" a="Minutas" b="e produtividade." />
        <Vazio>Os painéis de produtividade são restritos ao juiz e às chefias.</Vazio>
      </main>
    );
  }
  const sp = await searchParams;
  const painel: Painel = permitidos.includes(sp.painel as Painel) ? (sp.painel as Painel) : permitidos[0];
  const movimento = painel === "movimento" ? await getMovimento() : null;
  const magistrado = painel === "movimento" ? (await perfil(u)).magistrado : false;
  const ver = (sp.ver || "").slice(0, 200);
  const proc = (sp.proc || "").slice(0, 40);
  const rec = movimento ? recortar(movimento, ver, proc, magistrado) : null;
  const r = painel === "gabinete" ? await getProdutividadeGabinete() : null;
  const semPlanilha = r === "sem-planilha";
  const dados = r && r !== "sem-planilha" ? r : null;
  const planilha = await planilhaGabinete();
  const meses = dados?.meses.filter((m) => m.total > 0) || [];
  const ano = sp.periodo === "ano";
  const sel = meses.find((m) => m.mes === Number(sp.mes)) || null;
  const gabinete = painel === "gabinete"
    ? (await getFichas().catch(() => [])).filter((f) => /^gabinete$/i.test(f.setor)).map(curto)
    : [];

  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Produtividade" a="Minutas" b="e produtividade." />
        <p className="sub">Painel de {NOMES[painel].toLowerCase()}: só {QUEM[painel]} veem esta página.</p>
      </div>
      {permitidos.length > 1 && (
        <nav className="pes-abas prod-abas" aria-label="Painéis">
          {permitidos.map((p) => (
            <Link key={p} href={`/produtividade?painel=${p}`} className={p === painel ? "ativa" : ""} aria-current={p === painel ? "page" : undefined}>{NOMES[p]}</Link>
          ))}
        </nav>
      )}
      {painel === "gabinete" && semPlanilha && <Vazio>Para ligar este painel, informe na aba <b>Unidade</b> da planilha o campo <b>Planilha de produtividade do gabinete</b> (link da planilha de controle de minutas, uma aba por mês).</Vazio>}
      {painel === "gabinete" && !semPlanilha && !dados && <Vazio tom="erro">Não foi possível ler a planilha de produtividade agora. Tente de novo em instantes.</Vazio>}
      {painel === "gabinete" && dados && meses.length > 0 && (
        <Gabinete meses={meses} sel={sel} ano={ano} geradoEm={dados.geradoEm} duplicadas={dados.duplicadas} avisos={dados.avisos} gabinete={gabinete} planilha={planilha} />
      )}
      {painel === "movimento" && movimento && <MovimentoPainel mv={movimento} rec={rec} ver={ver} proc={proc} magistrado={magistrado} />}
      {painel !== "gabinete" && painel !== "movimento" && (
        <Vazio>O painel de produtividade {painel === "secretaria" ? "da Secretaria" : "dos oficiais de justiça"} está em preparação. Quando ficar pronto, aparece aqui só para {QUEM[painel]}.</Vazio>
      )}
    </main>
  );
}
