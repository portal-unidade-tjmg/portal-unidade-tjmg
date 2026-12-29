import "../assinaturas/fila.css";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { COMARCA_DAQUI, PLANTAO_NOME, PLANTAO_URL, acessoPlantao, equipeNaEscala, getHistoricoPlantao, getListasPlantao, aguardaDevolucao, emAberto, mesmaPessoa, paraAssinar, type Expediente } from "@/lib/plantao-expedientes";
import { TituloPagina } from "@/components/TituloPagina";
import { Vazio } from "@/components/Vazio";
import { Chip, type Situacao } from "@/components/Chips";
import Caixa from "@/components/Caixa";
import { assinado, atualizar, escala } from "./acao";

export const metadata: Metadata = { title: "Plantão" };
export const dynamic = "force-dynamic";

const COMARCA = COMARCA_DAQUI;
const GID = "318470208"; // aba Expedientes

const chipDe = (e: Expediente): { s: Situacao; t: string } =>
  !e.situacao ? { s: "atencao", t: "Sem situação" }
    : /^finalizad/i.test(e.situacao) ? { s: "feito", t: "Finalizado" }
      : paraAssinar(e) ? { s: "atencao", t: "Para assinatura" }
        : /^aguardando resposta/i.test(e.situacao) ? { s: "pendente", t: "Aguardando resposta" }
          : aguardaDevolucao(e) ? { s: "pendente", t: "Aguarda devolução à origem" }
            : /^em andamento/i.test(e.situacao) ? { s: "pronta", t: "Em andamento" }
              : { s: "pendente", t: e.situacao };

type Visao = "minhas" | "assinar" | "comarca" | "abertas" | "passagem" | "finalizados" | "planilha" | "assinados" | "mesa" | "equipe" | "historico";

/**
 * Plantão da microrregião : espelho da planilha do plantão. A equipe da unidade também lança e atualiza
 * por aqui (grava na planilha, pelo Apps Script); as outras comarcas seguem direto na planilha. Só entra quem é o juiz
 * titular ou está na escala/planilha.
 */
export default async function Plantao({ searchParams }: { searchParams: Promise<{ v?: string; c?: string; s?: string; ok?: string; erro?: string; feito?: string }> }) {
  const u = await requireUser();
  const [a, sp] = await Promise.all([acessoPlantao(u), searchParams]);
  if (!a.ve) {
    return (
      <main className="pagina">
        <TituloPagina etq="Plantão" a="Plantão" b="da microrregião." />
        <Vazio>Esta página é de quem está na escala do plantão. Se você foi escalado e não vê os expedientes, confira com a chefia se o seu nome está na planilha.</Vazio>
      </main>
    );
  }
  const cab = (
    <>
      <TituloPagina etq="Seção extraordinária" a="Plantão" b="da microrregião." />
      <p className="aud-sub">{PLANTAO_NOME}. Funciona à parte da rotina da comarca. A planilha continua sendo o lugar de todas as comarcas; o que a equipe de {COMARCA_DAQUI} lança ou atualiza aqui é gravado nela.</p>
      <nav className="nv-acoes" aria-label="Planilha do plantão">
        {a.naEscala && <Link className="principal" href="/plantao/novo">Novo expediente</Link>}
        <a href={`${PLANTAO_URL}#gid=${GID}`} target="_blank" rel="noopener noreferrer">Abrir no Google Planilhas</a>
      </nav>
    </>
  );
  // Chefia de secretaria: cadastro de servidor em destaque, na própria tela.
  const foraDaEscala = a.facil ? (await equipeNaEscala().catch(() => ({ pessoas: [], lida: false }))).pessoas.filter((x) => !x.dentro) : [];
  const facil = a.facil && (
    <details className="pl-facil">
      <summary><span className="pl-dest">＋ Cadastrar servidor no plantão</span></summary>
      <form action={escala}>
        <input type="hidden" name="op" value="incluir" /><input type="hidden" name="volta" value="plantao" />
        <label className="pl-campo"><span>Quem entra na escala</span>
          <select name="nome" required defaultValue="">
            <option value="" disabled>Escolha na equipe</option>
            {foraDaEscala.map((x) => <option key={x.nome} value={x.nome}>{x.nome}{x.cargo ? ` · ${x.cargo}` : ""}</option>)}
          </select>
        </label>
        <button type="submit" className="btn btn-principal">Incluir no plantão</button>
        <Link href="/plantao/escala" className="btn btn-linha">Ver a escala inteira</Link>
        <small>A pessoa passa a ver o Plantão no Portal e entra na lista &quot;Servidor designado&quot; da planilha.</small>
      </form>
    </details>
  );
  if (!a.lista) {
    return (
      <main className="pagina">
        {cab}
        <Vazio tom="erro">Não foi possível ler a planilha do plantão agora. Se o aviso continuar, a planilha precisa ser compartilhada, como leitor, com a conta do Portal.</Vazio>
      </main>
    );
  }
  const lista = a.lista;
  const listas = await getListasPlantao();
  const situacoes = listas?.situacao || [];
  const abertas = lista.filter(emAberto);
  const daqui = abertas.filter((e) => e.comarca === COMARCA);
  const incompletos = lista.filter((e) => e.incompleto);
  const finalizados = lista.filter((e) => !emAberto(e));
  const assinar = a.juiz ? a.meu.assinar : [];
  // Apoio do juiz: acompanha o que espera a assinatura dele, sem os botões de juiz.
  const doJuiz = a.apoio ? daqui.filter(paraAssinar) : [];
  // Conferência do juiz: tudo o que foi dado como assinado pelo botão "Assinado" (a marca fica na observação da planilha).
  const euJuiz = (e: Expediente) => a.nomes.some((n) => mesmaPessoa(e.magistrado, n));
  const assinados = (a.juiz || a.apoio ? lista : [])
    .filter((e) => (a.juiz ? euJuiz(e) : e.comarca === COMARCA))
    .flatMap((e) => [...e.obs.matchAll(/Assinado em (\d{2})\/(\d{2}) às (\d{2}:\d{2})\./g)].map((m) => ({ e, dia: `${m[1]}/${m[2]}`, ordem: `${m[2]}${m[1]}${m[3]}`, hora: m[3] })))
    .sort((x, y) => y.ordem.localeCompare(x.ordem));
  const diasAssinados = [...new Set(assinados.map((x) => x.dia))];
  const hojeDM = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }).format(new Date());
  const assinadosHoje = assinados.filter((x) => x.dia === hojeDM).length;
  const leObs = (e: Expediente) => meu(e) || (a.apoio && e.comarca === COMARCA);
  // Seção própria: a "Mesa do plantão" mostra só o que depende de quem entrou e o que
  // ela já resolveu; o que está com a equipe fica na aba Equipe, sem pesar na mesa.
  const temMesa = a.juiz || a.apoio || a.meu.participa;
  const pedida = (["minhas", "assinar", "comarca", "abertas", "passagem", "finalizados", "planilha", "assinados", "mesa", "equipe", "historico"].includes(sp.v || "") ? sp.v : temMesa ? "mesa" : "comarca") as Visao;
  const v: Visao = ["minhas", "assinar", "assinados"].includes(pedida) ? "mesa" : pedida === "equipe" ? "comarca" : pedida;
  const aba = v === "mesa" ? "mesa" : v === "passagem" || v === "planilha" || v === "historico" ? v : "equipe";

  const comarcas = [...new Set(abertas.map((e) => e.comarca).filter(Boolean))].sort((x, y) => x.localeCompare(y, "pt-BR"));
  const setores = [...new Set(abertas.map((e) => e.setor).filter(Boolean))].sort((x, y) => x.localeCompare(y, "pt-BR"));
  const fc = comarcas.includes(sp.c || "") ? sp.c! : "", fs = setores.includes(sp.s || "") ? sp.s! : "";

  const meu = (e: Expediente) => a.nomes.some((n) => mesmaPessoa(e.servidor, n) || mesmaPessoa(e.magistrado, n));
  const DIAS = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];
  const entradaDe = (t: string) => {
    const m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    return m ? { dm: `${m[1]}/${m[2]}`, sem: DIAS[new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])).getUTCDay()] } : { dm: t || "–", sem: "" };
  };
  /** Linha no desenho da aba Assinaturas: data à esquerda, tipo em destaque, pastilhas e botões à direita. */
  const Linha = ({ e }: { e: Expediente }) => {
    const c = chipDe(e), q = entradaDe(e.entrada), minhaAss = a.juiz && assinar.includes(e);
    return (
      <div className={`fa-item pl-fa${minhaAss ? " urgente" : ""}`}>
        <div className="fa-hora"><b>{q.dm}</b>{q.sem && <span>{q.sem} · entrada</span>}</div>
        <div className="fa-meio">
          <div className="fa-ato">{e.urgencia || "Tipo não informado"}</div>
          <div className="fa-sub">
            <span className="proc">{e.processo}</span>
            <span>{e.servidor ? `Com ${e.servidor}` : "Sem servidor designado"}</span>
            <span>{[e.setor, e.comarca, !euJuiz(e) && e.magistrado].filter(Boolean).join(" · ")}</span>
          </div>
          {e.obs && leObs(e) && <div className="fa-obs">{e.obs}</div>}
          {e.incompleto && <div className="fa-obs pl-falta">Cadastro incompleto na planilha</div>}
        </div>
        <div className="fa-fim">
          {e.sistema && <span className="fa-pill fa-sis">{e.sistema}</span>}
          <Chip situacao={c.s} texto={c.t} />
          {minhaAss && (
            <form action={assinado} className="pl-assinei">
              <input type="hidden" name="linha" value={e.linha} /><input type="hidden" name="processo" value={e.processo} />
              <button type="submit" className="btn btn-linha btn-p" title="Grava Em andamento na planilha: volta à equipe para cumprir e finalizar">Assinado</button>
            </form>
          )}
        </div>
        <div className="pl-fa-pe">
          {e.comarca === COMARCA && a.naEscala && situacoes.length > 0 && (
            <details className="pl-atualizar">
              <summary>Atualizar situação</summary>
              <form action={atualizar}>
                <input type="hidden" name="linha" value={e.linha} /><input type="hidden" name="processo" value={e.processo} /><input type="hidden" name="v" value={v} />
                <label><span>Situação</span>
                  <select name="situacao" defaultValue={situacoes.includes(e.situacao) ? e.situacao : ""} required>
                    <option value="" disabled>Escolha</option>
                    {situacoes.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </label>
                {leObs(e) && <label className="pl-at-obs"><span>Observação da equipe</span><input name="obs" defaultValue={e.obs} maxLength={500} placeholder="O que falta fazer" /></label>}
                <button type="submit" className="btn btn-principal">Gravar na planilha</button>
              </form>
            </details>
          )}
          <a href={`${PLANTAO_URL}#gid=${GID}&range=A${e.linha}`} target="_blank" rel="noopener noreferrer">Abrir na planilha</a>
          {sp.ok === String(e.linha) && <small className="pl-gravado" role="status">Gravado na planilha.</small>}
        </div>
      </div>
    );
  };
  const Lista = ({ l, nada }: { l: Expediente[]; nada: string }) =>
    l.length ? <>{l.map((e) => <Linha key={e.linha} e={e} />)}</> : <div className="aud-linha"><small>{nada}</small></div>;

  // Mesa: o que depende de quem entrou, o que já resolveu e, só em número, o que está com a equipe.
  const depende = a.juiz ? assinar : a.apoio ? doJuiz : a.meu.minhas;
  const meusFinalizados = a.juiz || a.apoio ? [] : finalizados.filter((e) => a.nomes.some((n) => mesmaPessoa(e.servidor, n)));
  const resolvidosN = a.juiz || a.apoio ? assinados.length : meusFinalizados.length;
  const comEquipe = daqui.filter((e) => !depende.includes(e));
  const porSituacao = Object.entries(comEquipe.reduce<Record<string, number>>((m, e) => { const k = chipDe(e).t; m[k] = (m[k] || 0) + 1; return m; }, {})).sort((x, y) => y[1] - x[1]);
  const quemDepende = a.apoio ? "do juiz" : "de você";
  // Histórico por dia: o que entrou (data de entrada), o que foi assinado (marca na observação) e o que foi movimentado
  // pelo Portal (aba "Histórico" da planilha). O que muda direto na planilha, por fora do Portal, não tem data registrada.
  const movs = v === "historico" ? await getHistoricoPlantao() : [];
  const chaveDia = (dm: string) => { const [d, m] = dm.split("/"); return `${+m < 7 ? 1 : 0}${m}${d}`; }; // o recesso vira o ano: janeiro vem depois de dezembro
  const hist = new Map<string, { entradas: Expediente[]; assin: typeof assinados; movs: NonNullable<typeof movs> }>();
  const dia = (dm: string) => { if (!hist.has(dm)) hist.set(dm, { entradas: [], assin: [], movs: [] }); return hist.get(dm)!; };
  if (v === "historico") {
    for (const e of lista) { const m = e.entrada.match(/^(\d{2})\/(\d{2})/); if (m) dia(`${m[1]}/${m[2]}`).entradas.push(e); }
    const todasAss = lista.flatMap((e) => [...e.obs.matchAll(/Assinado em (\d{2})\/(\d{2}) às (\d{2}:\d{2})\./g)].map((m) => ({ e, dia: `${m[1]}/${m[2]}`, ordem: `${m[2]}${m[1]}${m[3]}`, hora: m[3] })));
    for (const x of todasAss) dia(x.dia).assin.push(x);
    for (const m of movs || []) { const q = m.quando.match(/^(\d{2})\/(\d{2})/); if (q && m.movimento !== "Assinado") dia(`${q[1]}/${q[2]}`).movs.push(m); }
  }
  const diasHist = [...hist.keys()].sort((x, y) => chaveDia(y).localeCompare(chaveDia(x)));
  const serie = [...diasHist].reverse().slice(-14).map((d) => { const h = hist.get(d)!; return { d, reg: h.entradas.length, ass: h.assin.length, fin: h.movs.filter((m) => /^finaliz/i.test(m.para)).length }; });
  const SERIES = [{ k: "reg" as const, l: "Registrados", c: "#2B5FB0" }, { k: "ass" as const, l: "Assinados", c: "#D9A80F" }, { k: "fin" as const, l: "Finalizados pelo Portal", c: "#2F8F6B" }];
  const maxY = Math.max(4, ...serie.flatMap((x) => [x.reg, x.ass, x.fin]));
  const passo = maxY <= 8 ? 2 : maxY <= 20 ? 5 : 10, topoY = Math.ceil(maxY / passo) * passo;
  const GW = Math.max(560, serie.length * 92 + 64), GH = 250, base = 206, alt = 170;

  const abas: { id: string; href: string; l: string; n?: number; so?: boolean }[] = [
    { id: "mesa", href: "/plantao?v=mesa", l: "Mesa do plantão", n: depende.length, so: temMesa },
    { id: "equipe", href: "/plantao?v=comarca", l: "Equipe", n: daqui.length },
    { id: "passagem", href: "/plantao?v=passagem", l: "Passagem", n: incompletos.length || undefined },
    { id: "historico", href: "/plantao?v=historico", l: "Histórico" },
    { id: "planilha", href: "/plantao?v=planilha", l: "Planilha" },
  ];

  const filtradas = abertas.filter((e) => (!fc || e.comarca === fc) && (!fs || e.setor === fs));
  const url = (c: string, s: string) => `/plantao?v=abertas${c ? `&c=${encodeURIComponent(c)}` : ""}${s ? `&s=${encodeURIComponent(s)}` : ""}`;

  return (
    <main className="pagina">
      {cab}
      {facil}
      {sp.feito && <p className="pl-feito-msg" role="status">{sp.feito.slice(0, 200)}</p>}
      {!a.naEscala && <p className="pl-pe" style={{ margin: "0 0 12px" }}>Você não está na escala: vê as consultas e cuida da escala, mas não lança nem atualiza expediente.</p>}
      {sp.erro && <p className="pl-erro" role="alert">{sp.erro.slice(0, 300)}</p>}
      <nav className="pl-abas" aria-label="Abas do plantão">
        {abas.filter((x) => x.so !== false).map((x) => (
          <Link key={x.id} href={x.href} aria-current={aba === x.id ? "page" : undefined}>{x.l}{x.n !== undefined && <b>{x.n}</b>}</Link>
        ))}
        {a.gestor && <Link href="/plantao/escala">Escala</Link>}
      </nav>

      {aba === "equipe" && (
        <nav className="nv-filtros" aria-label="O que mostrar">
          <Link href="/plantao?v=comarca" aria-current={v === "comarca" ? "true" : undefined}>{COMARCA} em aberto · {daqui.length}</Link>
          <Link href="/plantao?v=abertas" aria-current={v === "abertas" ? "true" : undefined}>Microrregião em aberto · {abertas.length}</Link>
          <Link href="/plantao?v=finalizados" aria-current={v === "finalizados" ? "true" : undefined}>Finalizados · {finalizados.length}</Link>
        </nav>
      )}

      {v === "abertas" && (
        <>
          <nav className="nv-filtros" aria-label="Comarca ou unidade">
            <Link href={url("", fs)} aria-current={!fc ? "true" : undefined}>Todas as comarcas</Link>
            {comarcas.map((c) => <Link key={c} href={url(c, fs)} aria-current={fc === c ? "true" : undefined}>{c}</Link>)}
          </nav>
          <nav className="nv-filtros" aria-label="Setor">
            <Link href={url(fc, "")} aria-current={!fs ? "true" : undefined}>Todos os setores</Link>
            {setores.map((s) => <Link key={s} href={url(fc, s)} aria-current={fs === s ? "true" : undefined}>{s}</Link>)}
          </nav>
        </>
      )}

      {v === "passagem" ? (
        <div className="cx-pilha">
          <Caixa id="pl-incompletos" memoria="plantao:incompletos" titulo="Cadastros incompletos" urgente={incompletos.length > 0} resumo={`${incompletos.length} · complete na planilha os campos em coral`} altura={340}>
            <Lista l={incompletos} nada="Nenhum cadastro incompleto." />
          </Caixa>
          <Caixa id="pl-resposta" memoria="plantao:resposta" titulo="Aguardando resposta ou devolução" resumo={`${abertas.filter((e) => /^aguardando/i.test(e.situacao)).length} · confira nos sistemas antes de sair`} altura={340}>
            <Lista l={abertas.filter((e) => /^aguardando/i.test(e.situacao))} nada="Nada aguardando resposta ou devolução." />
          </Caixa>
          <Caixa id="pl-demais" memoria="plantao:demais" titulo="Demais pendências" resumo={`${abertas.filter((e) => !/^aguardando/i.test(e.situacao)).length} · ficam para a próxima equipe`} altura={340}>
            <Lista l={abertas.filter((e) => !/^aguardando/i.test(e.situacao))} nada="Nenhuma outra pendência." />
          </Caixa>
          <p className="pl-pe">Antes de sair: atualize a situação de cada expediente, anote o próximo passo na observação e comunique as urgências diretamente ao plantonista.</p>
        </div>
      ) : v === "mesa" ? (
        <div className="pl-mesa">
          <ul className="nv-linhas pl-panorama" aria-label="Panorama">
            <li className={depende.length ? "nv-ln-dest" : undefined}><span className="pl-fixo"><span className="lb">Depende {quemDepende}</span><span className="oq"><b>{depende.length}</b> {a.juiz || a.apoio ? (depende.length === 1 ? "minuta para assinar" : depende.length ? "minutas para assinar" : "nada para assinar agora") : (depende.length ? "em aberto com você" : "nada em aberto com você")}</span><span className="ln" /></span></li>
            <li><span className="pl-fixo"><span className="lb">Já resolvido</span><span className="oq"><b>{resolvidosN}</b> {a.juiz || a.apoio ? `${resolvidosN === 1 ? "assinatura" : "assinaturas"} neste plantão · ${assinadosHoje} hoje` : (resolvidosN === 1 ? "expediente seu finalizado" : "expedientes seus finalizados")}</span><span className="ln" /></span></li>
            <li className="pl-calmo"><Link href="/plantao?v=comarca"><span className="lb">Com a equipe</span><span className="oq"><b>{comEquipe.length}</b> em andamento em {COMARCA}, não dependem {quemDepende}</span><span className="ln">Ver →</span></Link></li>
          </ul>
          <div className="cx-pilha">
            <Caixa id="pl-depende" memoria="plantao:depende" titulo={`Depende ${quemDepende}`} urgente={false} resumo={depende.length ? `${depende.length} · ${a.juiz ? "assine no sistema e marque Assinado" : a.apoio ? "aguardando a assinatura do juiz" : "atualize a situação quando concluir"}` : "nada agora"} altura={900}>
              <Lista l={depende} nada={a.juiz ? "Nada aguardando a sua assinatura." : a.apoio ? "Nada aguardando a assinatura do juiz." : "Nenhum expediente em aberto com você."} />
            </Caixa>
            <Caixa id="pl-resolvido" memoria="plantao:resolvido" titulo={a.juiz ? "Já assinado por você" : a.apoio ? "Já assinado pelo juiz" : "Já finalizado por você"} resumo={a.juiz || a.apoio ? `${assinados.length} · ${assinadosHoje} hoje` : String(meusFinalizados.length)} altura={420}>
              {a.juiz || a.apoio ? (
                <div className="pl-assinados">
          {!assinados.length && <div className="aud-linha"><small>Nenhum expediente foi dado como assinado pelo botão &quot;Assinado&quot;.</small></div>}
          {diasAssinados.map((d) => {
            const doDia = assinados.filter((x) => x.dia === d);
            return (
              <div key={d} className="pl-dia">
                <h3>{d === hojeDM ? `Hoje, ${d}` : d} <span>{doDia.length} {doDia.length === 1 ? "assinatura" : "assinaturas"}</span></h3>
                {doDia.map((x, i) => {
                  const c = chipDe(x.e);
                  return (
                    <div className="aud-linha pl-exp" key={`${x.e.linha}-${i}`}>
                      <div>
                        <b>{x.hora} · {x.e.processo} · {x.e.urgencia || "tipo não informado"}</b>
                        <small>{[x.e.comarca, x.e.setor, x.e.servidor, x.e.sistema].filter(Boolean).join(" · ")}</small>
                      </div>
                      <div className="pl-lado">
                        <Chip situacao={c.s} texto={c.t} />
                        <a href={`${PLANTAO_URL}#gid=${GID}&range=A${x.e.linha}`} target="_blank" rel="noopener noreferrer">Abrir na planilha</a>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
                </div>
              ) : <Lista l={meusFinalizados} nada="Nenhum expediente seu finalizado ainda." />}
            </Caixa>
          </div>
          {(a.juiz || a.apoio) && <p className="pl-pe">Em &quot;Já assinado&quot; entram as assinaturas marcadas pelo botão &quot;Assinado&quot; do Portal.</p>}
        </div>
      ) : v === "historico" ? (
        <div className="pl-hist">
          <section className="pl-graf" aria-label="Movimentação do plantão por dia">
            <header>
              <h2>Movimentação por dia</h2>
              <ul className="pl-leg">{SERIES.map((s) => <li key={s.k}><i style={{ background: s.c }} />{s.l}</li>)}</ul>
            </header>
            {serie.length ? (
              <div className="pl-graf-rolo">
                <svg viewBox={`0 0 ${GW} ${GH}`} width={GW} height={GH} role="img" aria-label="Barras por dia: expedientes registrados, assinados e finalizados. Os mesmos números estão na tabela abaixo do gráfico.">
                  {Array.from({ length: topoY / passo + 1 }, (_, i) => i * passo).map((t) => (
                    <g key={t}><line x1="44" x2={GW - 8} y1={base - (t / topoY) * alt} y2={base - (t / topoY) * alt} stroke={t ? "#E1E7EF" : "#B7C4D5"} strokeWidth="1" /><text x="36" y={base - (t / topoY) * alt + 4} textAnchor="end" fontSize="11" fill="#6A788C">{t}</text></g>
                  ))}
                  {serie.map((x, i) => {
                    const x0 = 56 + i * 92;
                    return (
                      <g key={x.d}>
                        {SERIES.map((s, j) => {
                          const n = x[s.k], hh = (n / topoY) * alt;
                          return n ? (
                            <g key={s.k}>
                              <title>{`${x.d}: ${n} ${s.l.toLowerCase()}`}</title>
                              <path d={`M${x0 + j * 24},${base} v${-(hh - 4)} q0,-4 4,-4 h14 q4,0 4,4 v${hh - 4} z`} fill={s.c} />
                              <text x={x0 + j * 24 + 11} y={base - hh - 5} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#14243B">{n}</text>
                            </g>
                          ) : null;
                        })}
                        <text x={x0 + 35} y={base + 20} textAnchor="middle" fontSize="12" fill="#44546A">{x.d}</text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            ) : <p className="pl-pe" style={{ padding: "0 18px 14px" }}>Ainda não há expedientes para o gráfico.</p>}
            {serie.length > 0 && (
              <details className="pl-graf-tab">
                <summary>Ver os números em tabela</summary>
                <table><thead><tr><th scope="col">Dia</th>{SERIES.map((s) => <th key={s.k} scope="col">{s.l}</th>)}</tr></thead>
                  <tbody>{serie.map((x) => <tr key={x.d}><th scope="row">{x.d}</th><td>{x.reg}</td><td>{x.ass}</td><td>{x.fin}</td></tr>)}</tbody></table>
              </details>
            )}
          </section>
          {movs === null && <p className="pl-erro" role="note">A planilha ainda não tem a aba &quot;Histórico&quot;. Sem ela, o Portal mostra o que entrou e o que foi assinado em cada dia, mas não guarda as mudanças de situação.</p>}
          {diasHist.map((d) => {
            const h = hist.get(d)!;
            return (
              <section key={d} className="aud-caixa pl-lista pl-assinados pl-hist-dia" aria-label={`Dia ${d}`}>
                <div className="pl-dia"><h3>{d === hojeDM ? `Hoje, ${d}` : d} <span>{[`${h.entradas.length} ${h.entradas.length === 1 ? "registrado" : "registrados"}`, `${h.assin.length} ${h.assin.length === 1 ? "assinado" : "assinados"}`, `${h.movs.length} ${h.movs.length === 1 ? "movimentação" : "movimentações"}`].join(" · ")}</span></h3></div>
                {h.entradas.length > 0 && <h4>Registrados neste dia</h4>}
                {h.entradas.map((e) => { const c = chipDe(e); return (
                  <div className="aud-linha pl-exp" key={`e${e.linha}`}><div><b>{e.processo} · {e.urgencia || "tipo não informado"}</b><small>{[e.comarca, e.setor, e.servidor, e.sistema].filter(Boolean).join(" · ")}</small></div><div className="pl-lado"><Chip situacao={c.s} texto={`Hoje: ${c.t}`} /></div></div>
                ); })}
                {h.assin.length > 0 && <h4>Assinados neste dia</h4>}
                {[...h.assin].sort((x, y) => x.ordem.localeCompare(y.ordem)).map((x, i) => (
                  <div className="aud-linha pl-exp" key={`a${x.e.linha}-${i}`}><div><b>{x.hora} · {x.e.processo}</b><small>{[x.e.urgencia, `magistrado: ${x.e.magistrado}`].filter(Boolean).join(" · ")}</small></div></div>
                ))}
                {h.movs.length > 0 && <h4>Movimentados pelo Portal neste dia</h4>}
                {[...h.movs].sort((x, y) => x.quando.localeCompare(y.quando)).map((m, i) => (
                  <div className="aud-linha pl-exp" key={`m${i}`}><div><b>{m.quando.slice(11)} · {m.processo}</b><small>{`${m.de || "sem situação"} → ${m.para}${m.por ? ` · por ${m.por}` : ""}`}</small></div></div>
                ))}
              </section>
            );
          })}
          <p className="pl-pe">Os registrados seguem a data de entrada da planilha. As mudanças de situação entram aqui quando feitas pelo Portal; o que for alterado direto na planilha não tem data guardada.</p>
        </div>
      ) : v === "planilha" ? (
        <section className="pl-espelho" id="espelho" aria-label="Espelho da planilha">
          <div className="pl-esp-rolo" tabIndex={0}>
            <table>
              <caption>Espelho da aba Expedientes · {lista.length} {lista.length === 1 ? "linha" : "linhas"} · {abertas.length} em aberto. Para alterar, use &quot;Atualizar situação&quot; nas consultas acima.</caption>
              <thead><tr>{["Entrada", "Processo", "Tipo de urgência", "Comarca", "Magistrado", "Setor", "Servidor designado", "Situação", "Observação", "Sistema"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>
                {lista.map((e) => {
                  const c = chipDe(e);
                  return (
                    <tr key={e.linha} className={`${e.comarca === COMARCA ? "pl-daqui" : ""}${emAberto(e) ? "" : " pl-fim"}`}>
                      <td>{e.entrada}</td>
                      <th scope="row"><a href={`${PLANTAO_URL}#gid=${GID}&range=A${e.linha}`} target="_blank" rel="noopener noreferrer" title="Abrir esta linha no Google Planilhas">{e.processo || "—"}</a></th>
                      <td>{e.urgencia || <i className="pl-vz">falta</i>}</td>
                      <td>{e.comarca || <i className="pl-vz">falta</i>}</td>
                      <td>{e.magistrado || <i className="pl-vz">falta</i>}</td>
                      <td>{e.setor || <i className="pl-vz">falta</i>}</td>
                      <td>{e.servidor || "—"}</td>
                      <td><Chip situacao={c.s} texto={c.t} /></td>
                      <td className="pl-esp-obs">{e.obs ? (leObs(e) ? e.obs : <span title="Só o designado e o magistrado do expediente leem">reservada</span>) : ""}</td>
                      <td>{e.sistema}</td>
                    </tr>
                  );
                })}
                {!lista.length && <tr><td colSpan={10}>Nenhum expediente lançado.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="aud-caixa pl-lista" aria-label="Expedientes">
          {v === "comarca" && <Lista l={daqui} nada={`Nenhum expediente em aberto de ${COMARCA}.`} />}
          {v === "abertas" && <Lista l={filtradas} nada="Nenhum expediente em aberto com este filtro." />}
          {v === "finalizados" && <Lista l={finalizados} nada="Nenhum expediente finalizado." />}
        </section>
      )}
      <p className="pl-pe">Aparecem só o número do processo, o tipo de urgência e a situação. A observação da equipe só é mostrada a quem é o designado ou o magistrado do expediente.</p>
    </main>
  );
}
