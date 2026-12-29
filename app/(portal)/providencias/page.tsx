import type { Metadata } from "next";
import "../mesa/mesa.css";
import { requireUser } from "@/lib/user";
import { ehAssessorDoJuiz, perfil } from "@/lib/papel";
import { nomesEquipe, nomesJuizes } from "@/lib/tarefas";
import { setoresDe, setoresProvidencia } from "@/lib/pessoas";
import { aberta, comServidor, getProvidencias, ordenarProv, type Providencia } from "@/lib/providencias";
import { eventoAtivo, getComandos, getEventos, participaDoEvento, type Evento } from "@/lib/eventos";
import { agruparProv, CRITERIOS, type Criterio } from "@/lib/agruparProv";
import { LinhaProv } from "@/components/LinhaProv";
import { BuscaProvidencias } from "@/components/BuscaProvidencias";
import { FaixaEventos } from "@/components/FaixaEventos";
import Link from "next/link";
import { redirect } from "next/navigation";
import { addDays, ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import Caixa from "@/components/Caixa";
import { FormProvidencia } from "@/components/Providencias";
import { AtualizarSozinha } from "@/components/mesa/AtualizarSozinha";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { CabPagina } from "@/components/CabPagina";
import { LinhaAba } from "@/components/Paisagem";
import { distribuicao, faltou, prazos, primeira } from "@/lib/resumoAbas";
import { IconeRelogio } from "@/components/icones";

export const metadata: Metadata = { title: "Providências" };

const VERBO: Record<string, string> = {
  pendente: "pediu",
  andamento: "marcou em andamento",
  cumprida: "marcou como cumprida",
  ajuste: "reabriu para ajuste",
  finalizada: "finalizou",
  cancelada: "cancelou",
  editada: "editou o pedido",
  assumida: "assumiu",
  "comentário": "comentou em",
  devolvida: "devolveu ao setor",
};

/** Feed do magistrado: tudo o que aconteceu no canal, mais recente primeiro. */
function UltimasInteracoes({ lista }: { lista: Providencia[] }) {
  const iso = (s: string) => s.replace(/^(\d{2})\/(\d{2})\/(\d{4})(.*)$/, "$3-$2-$1$4");
  const eventos = lista
    .flatMap((p) => p.historico.map((h) => ({ ...h, titulo: p.descricao.slice(0, 70) + (p.descricao.length > 70 ? "…" : ""), processo: p.processo })))
    .sort((a, b) => iso(b.em).localeCompare(iso(a.em)))
    .slice(0, 12);
  return (
    <ul className="mesa-lista mesa-feed">
      {eventos.map((e, i) => (
        <li key={i}>
          <b>{e.por || "—"}</b> {VERBO[e.situacao] || e.situacao} &quot;{e.titulo}&quot;
          {e.nota && e.nota !== "Pedido criado" ? <span>: {e.nota.slice(0, 90)}{e.nota.length > 90 ? "…" : ""}</span> : null}
          <span className="tn"> · {e.em}</span>
        </li>
      ))}
    </ul>
  );
}

/** Chips de agrupamento (links ?ag=…). */
function Chips({ rota, ag, filtro }: { rota: string; ag: Criterio; filtro: string }) {
  return (
    <div className="pv-chips">
      <span className="rotulo">Agrupar por:</span>
      {(Object.keys(CRITERIOS) as Criterio[]).map((c) => (
        <Link key={c} className={`pv-chip ${ag === c ? "ativa" : ""}`} href={`${rota}?ag=${c}${filtro ? `&para=${encodeURIComponent(filtro)}` : ""}#todas`} scroll={false} aria-current={ag === c ? "page" : undefined}>
          {CRITERIOS[c]}
        </Link>
      ))}
    </div>
  );
}

/** A lista agrupada, em linhas fechadinhas. */
function CaixaAgrupada({ titulo, grupos, eventos, eu, euNome, hoje, meusSetores, nomes }: {
  titulo: string; grupos: { chave: string; rotulo: string; itens: Providencia[] }[];
  eventos: Evento[]; eu: { magistrado: boolean; chefia: boolean; visitante: boolean }; euNome: string; hoje: string; meusSetores: string[]; nomes: string[];
}) {
  const nomeEv = new Map(eventos.map((e) => [e.id, e.nome]));
  const leitor = eu.visitante;
  return (
    <div aria-label={titulo} role="group">
      {grupos.length === 0 && <div style={{ padding: "12px 16px" }}><Vazio tom="ok">Nada por aqui. Bom sinal.</Vazio></div>}
      {grupos.map((g) => {
        const ev = eventos.find((e) => e.id === g.chave);
        const feitas = ev ? g.itens.filter((p) => !aberta(p) || p.situacao === "cumprida").length : 0;
        return (
          <div key={g.chave || "unico"} id={ev ? `ev-${ev.id}` : undefined}>
            {g.rotulo && (
              <div className="pv-grupo-rotulo pv-ev-topo">
                {ev ? <><Link href={`/eventos/${ev.id}`}>{ev.nome}</Link>{ev.data ? <span className="tn"> · {ev.data.split("-").reverse().join("/")}</span> : null}</> : g.rotulo}
                {ev && g.itens.length > 0 && (
                  <>
                    <span className="tn">{feitas} de {g.itens.length}</span>
                    <span className="pv-barra" aria-hidden><span style={{ width: `${Math.round((feitas / g.itens.length) * 100)}%` }} /></span>
                  </>
                )}
              </div>
            )}
            {g.itens.map((p) => (
              <LinhaProv
                key={p.id}
                p={p}
                hoje={hoje}
                eventoNome={nomeEv.get(p.eventoId) || ""}
                mostrarEvento={!ev}
                euNome={euNome}
                magistrado={eu.magistrado}
                podeMover={!leitor && (eu.magistrado || p.para === euNome || p.responsavel === euNome || p.por === euNome)}
                podeAssumir={!leitor && comServidor(p) && Boolean(p.setorDestino) && !p.responsavel && meusSetores.includes(p.setorDestino)}
                equipe={nomes}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}

export default async function Providencias({ searchParams }: { searchParams: Promise<{ para?: string; ag?: string ; ev?: string; v?: string }> }) {
  const u = await requireUser();
  const [eu, lista, equipe, setores, juizes, setoresMeus, eventos, comandos, sp] = await Promise.all([
    perfil(u),
    seguro(getProvidencias()),
    nomesEquipe(),
    setoresProvidencia(),
    nomesJuizes(),
    setoresDe(u.email),
    seguro(getEventos()).then((e) => e || []),
    getComandos(),
    searchParams,
  ]);
  if (sp.ev) redirect(`/eventos/${encodeURIComponent(sp.ev)}`);
  // O juiz sempre vê (e assume) o que foi pedido ao setor "Juiz".
  const meusSetores = eu.magistrado ? [...new Set([...setoresMeus, "Juiz"])] : setoresMeus;
  const hoje = ymd();
  const erro = !lista && <Vazio tom="erro">Não foi possível ler as providências agora. Tente de novo em alguns minutos.</Vazio>;
  const destinos = new Set([...(equipe || []).map((n) => n), ...juizes, ...setores.map((s) => `Setor: ${s}`)]);
  const filtro = sp.para && destinos.has(sp.para) ? sp.para : "";
  const ag: Criterio = sp.ag && sp.ag in CRITERIOS ? (sp.ag as Criterio) : "ordem";
  const todas = lista || [];
  const assessor = !eu.magistrado && !eu.visitante && (await ehAssessorDoJuiz(u));
  const veTudo = eu.magistrado || eu.visitante || assessor;

  // Quem está na equipe de um evento vê TODAS as providências dele (lógica de projeto).
  const meusEventos = new Set(eventos.filter((e) => participaDoEvento(e, eu.nome)).map((e) => e.id));
  const vePorPapel = veTudo
    ? todas
    : todas.filter((p) =>
        p.por === eu.nome || p.para === eu.nome || p.responsavel === eu.nome || p.apoios.includes(eu.nome) ||
        (p.setorDestino && meusSetores.includes(p.setorDestino)) ||
        (p.eventoId && meusEventos.has(p.eventoId)));
  const visiveis = vePorPapel;

  const abertas = visiveis.filter(aberta);
  // Da mais recente para a mais antiga: são as 30 primeiras que aparecem; as demais, pela busca.
  const isoData = (s: string) => s.replace(/^(\d{2})\/(\d{2})\/(\d{4})(.*)$/, "$3-$2-$1$4");
  const encerradas = visiveis.filter((p) => !aberta(p)).sort((a, b) => isoData(b.alteradoEm || b.em).localeCompare(isoData(a.alteradoEm || a.em)));
  const grupos = agruparProv(abertas, ag, eventos);
  const eventosForm = eventos.filter((e) => eventoAtivo(e, hoje)).map((e) => ({ id: e.id, nome: e.nome }));
  // Cada pedido em aberto cai numa aba só, na primeira que couber (16/12/2026).
  const na = ordenarProv(abertas);
  const fazer = na.filter(comServidor);
  const amanha = addDays(hoje, 1);
  const conferir = na.filter((p) => p.situacao === "cumprida");
  const maximas = fazer.filter((p) => p.limite);
  const urgentes = fazer.filter((p) => p.urgente && !p.limite);
  const perto = fazer.filter((p) => !p.urgente && !p.limite && p.prazo && p.prazo <= amanha);
  const resto = fazer.filter((p) => !maximas.includes(p) && !urgentes.includes(p) && !perto.includes(p));
  const semResp = resto.filter((p) => p.setorDestino && !p.responsavel);
  const equipeCom = resto.filter((p) => !semResp.includes(p));
  const nomeEv = new Map(eventos.map((e) => [e.id, e.nome]));
  const linhas = (l: Providencia[], enc = false) => l.map((p) => (
    <LinhaProv key={p.id} p={p} hoje={hoje} eventoNome={nomeEv.get(p.eventoId) || ""} euNome={eu.nome} magistrado={eu.magistrado} equipe={equipe || []}
      podeMover={!enc && !eu.visitante && (eu.magistrado || p.para === eu.nome || p.responsavel === eu.nome || p.por === eu.nome)}
      podeAssumir={!enc && !eu.visitante && comServidor(p) && Boolean(p.setorDestino) && !p.responsavel && meusSetores.includes(p.setorDestino)} />
  ));
  const arquivados = eventos.filter((e) => !eventoAtivo(e, hoje) && (veTudo || participaDoEvento(e, eu.nome)));
  const abas: AbaPaisagem[] = [
    ...(maximas.length ? [{ id: "maxima", titulo: "Máxima urgência", n: maximas.length, resumo: primeira(maximas, eu.nome), alerta: `Até as ${maximas[0].limite.slice(11)}`, conteudo: linhas(maximas) }] : []),
    { id: "urgentes", titulo: "Urgentes", n: urgentes.length, resumo: urgentes.length ? primeira(urgentes, eu.nome) : "Nenhuma urgente.", alerta: prazos(urgentes, hoje), conteudo: linhas(urgentes) },
    { id: "prazo", titulo: "Prazo vencido ou até amanhã", n: perto.length, resumo: perto.length ? primeira(perto, eu.nome) : "Nada vencendo.", alerta: prazos(perto, hoje), conteudo: linhas(perto) },
    { id: "conferir", titulo: eu.magistrado || eu.chefia ? "Para conferir" : "Cumpridas, em conferência", n: conferir.length, resumo: conferir.length ? `Cumpridas por ${distribuicao(conferir)}` : "Nada aguardando conferência.", conteudo: linhas(conferir) },
    { id: "sem-responsavel", titulo: "Sem responsável", n: semResp.length, resumo: semResp.length ? `Na fila: ${distribuicao(semResp)}` : "Nenhuma, fora as urgentes e as com prazo.", conteudo: linhas(semResp) },
    { id: "equipe", titulo: "Com a equipe", n: equipeCom.length, resumo: equipeCom.length ? `Com ${distribuicao(equipeCom)}` : "Nada em andamento sem urgência.", conteudo: linhas(equipeCom) },
    {
      id: "todas", titulo: "Todas em aberto", n: abertas.length, resumo: "Agrupe por evento, processo, setor, pessoa ou situação",
      conteudo: <><Chips rota="/providencias" ag={ag} filtro={filtro} /><CaixaAgrupada titulo="Todas em aberto" grupos={grupos} eventos={eventos} eu={eu} euNome={eu.nome} hoje={hoje} meusSetores={meusSetores} nomes={equipe || []} /></>,
    },
    {
      id: "encerradas", titulo: "Finalizadas e canceladas", n: encerradas.length, sempre: arquivados.length > 0,
      resumo: encerradas.length ? (encerradas.length > 30 ? "Abre as 30 mais recentes; as outras, pela busca" : `Última em ${(encerradas[0].alteradoEm || encerradas[0].em).slice(0, 5)}`) : "Nenhuma ainda.",
      conteudo: <>{linhas(encerradas.slice(0, 30), true)}{arquivados.length > 0 && <><h3 className="ap-sub">Eventos passados e arquivados</h3>{arquivados.map((e) => { const n = todas.filter((p) => p.eventoId === e.id).length; return <LinhaAba key={e.id} t={<Link href={`/eventos/${e.id}`}>{e.nome}</Link>} d={[e.data && e.data.split("-").reverse().join("/"), e.processo, e.situacao === "encerrada" ? "arquivado" : "a data passou"].filter(Boolean).join(" · ")} v={n === 1 ? "1 providência" : `${n} providências`} />; })}</>}</>,
    },
    ...(veTudo ? [{ id: "interacoes", titulo: "Últimas movimentações", valor: <IconeRelogio size={36} />, resumo: "Quem pediu, cumpriu, comentou ou finalizou", conteudo: <UltimasInteracoes lista={visiveis} /> }] : []),
  ];

  // Três visões por direção do pedido (24/12/2026): o que me pediram, o que eu pedi e o que pediram aos outros.
  const comigo = (p: Providencia) => p.para === eu.nome || p.responsavel === eu.nome;
  const doMeuSetor = (p: Providencia) => Boolean(p.setorDestino) && !p.responsavel && !p.para && meusSetores.includes(p.setorDestino);
  const vMim = na.filter((p) => comigo(p) || (comServidor(p) && doMeuSetor(p)));
  const vPedi = na.filter((p) => p.por === eu.nome && !vMim.includes(p));
  const vOutros = na.filter((p) => !vMim.includes(p) && !vPedi.includes(p));
  const visao = sp.ag || sp.v === "situacao" ? "situacao" : sp.v === "pedi" ? "pedi" : sp.v === "outros" ? "outros" : "mim";
  const urg = (l: Providencia[]) => l.filter((p) => comServidor(p) && (p.urgente || p.limite || (p.prazo && p.prazo <= hoje))).length;
  const paraFazer = vMim.filter((p) => comigo(p) && comServidor(p));
  const naFila = vMim.filter((p) => !comigo(p));
  const cumpridasMinhas = vMim.filter((p) => comigo(p) && p.situacao === "cumprida");
  const ABAS: { id: string; t: string; n?: number }[] = [
    { id: "mim", t: "Minha mesa", n: paraFazer.length },
    { id: "pedi", t: "Eu pedi", n: vPedi.length },
    { id: "outros", t: "Equipe", n: vOutros.length },
    { id: "situacao", t: "Por situação" },
  ];
  const secao = (titulo: string, l: Providencia[], nota?: string) => l.length > 0 && (
    <Caixa key={titulo} id={`pv-${titulo.normalize("NFD").replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}`} titulo={titulo} altura={340}
      urgente={urg(l) > 0} resumo={`${l.length}${urg(l) ? ` · ${urg(l)} ${urg(l) === 1 ? "urgente ou vencida" : "urgentes ou vencidas"}` : ""}${nota ? ` · ${nota}` : ""}`}>
      <div className="nv-pv-lista">{linhas(l)}</div>
    </Caixa>
  );
  const quem = (p: Providencia) => p.responsavel || p.para || (p.setorDestino ? `fila: ${p.setorDestino}` : "sem responsável");
  const porQuem = (l: Providencia[]) => [...new Set(l.map(quem))].sort((a, b) => a.localeCompare(b, "pt-BR")).map((n) => secao(n.startsWith("fila: ") ? `Na fila do setor ${n.slice(6)}` : n === "sem responsável" ? "Sem responsável" : `Com ${n}`, l.filter((p) => quem(p) === n)));
  const corpo = visao === "mim" ? (
    <>
      {secao("Depende de você", paraFazer, "o que pediram a você ou você assumiu")}
      {secao("Na fila do seu setor", naFila, "ainda sem responsável; quem assume passa a responder")}
      {secao("Já cumprido por você", cumpridasMinhas, "aguardando a conferência de quem pediu")}
      {!vMim.length && <Vazio tom="ok">Ninguém pediu nada a você agora.</Vazio>}
    </>
  ) : visao === "pedi" ? (
    <>
      {secao("Para você conferir", vPedi.filter((p) => p.situacao === "cumprida"), "já cumpridas; falta você finalizar ou reabrir")}
      {porQuem(vPedi.filter(comServidor))}
      {!vPedi.length && <Vazio tom="ok">Você não tem pedidos em aberto com outras pessoas.</Vazio>}
    </>
  ) : visao === "outros" ? (
    <>
      {secao("Aguardando conferência", vOutros.filter((p) => p.situacao === "cumprida"))}
      {porQuem(vOutros.filter(comServidor))}
      {!vOutros.length && <Vazio tom="ok">Nada em aberto entre os outros.</Vazio>}
    </>
  ) : null;

  return (
    <main className="pagina">
      <AtualizarSozinha />
      <CabPagina titulo="Providências" sub={!lista ? "" : `${abertas.length} em aberto ${veTudo ? "na unidade" : "entre as suas, as do seu setor e as dos seus eventos"}.`} />
      {erro}
      <FaixaEventos eventos={eventos} provs={todas} euNome={eu.nome} veTudo={veTudo} gerenciaTudo={eu.magistrado || eu.chefia} leitor={eu.visitante} hoje={hoje} />
      <div className="mesa-main pag-abas">
        {!eu.visitante && (
          <details className="comp-novo">
            <summary className="btn btn-principal">Nova providência</summary>
            <FormProvidencia equipe={equipe || []} setores={setores} juizes={juizes} comandos={comandos} eventos={eventosForm} />
          </details>
        )}
        <BuscaProvidencias itens={visiveis} hoje={hoje} eventos={eventos.map((e) => ({ id: e.id, nome: e.nome }))} euNome={eu.nome} magistrado={eu.magistrado} leitor={eu.visitante} meusSetores={meusSetores} equipe={equipe || []}>
          {/* Mesma lógica da Mesa do plantão (29/12/2026): abas no lugar dos três quadros e, na mesa, só o que depende de quem entrou. */}
          <nav className="pl-abas" aria-label="De quem é o pedido">
            {ABAS.map((v) => (
              <Link key={v.id} href={`/providencias?v=${v.id}`} scroll={false} aria-current={visao === v.id ? "page" : undefined}>{v.t}{v.n !== undefined && <b>{v.n}</b>}</Link>
            ))}
          </nav>
          {lista && visao === "mim" && (
            <ul className="nv-linhas pl-panorama" aria-label="Panorama">
              <li className={paraFazer.length ? (urg(paraFazer) ? "nv-ln-urg" : "nv-ln-dest") : undefined}><span className="pl-fixo"><span className="lb">Depende de você</span><span className="oq"><b>{paraFazer.length}</b> {paraFazer.length ? `para fazer${urg(paraFazer) ? ` · ${urg(paraFazer)} ${urg(paraFazer) === 1 ? "urgente ou vencida" : "urgentes ou vencidas"}` : ""}` : "nada para fazer agora"}</span><span className="ln" /></span></li>
              <li><span className="pl-fixo"><span className="lb">Já cumprido por você</span><span className="oq"><b>{cumpridasMinhas.length}</b> aguardando a conferência de quem pediu</span><span className="ln" /></span></li>
              <li className="pl-calmo"><span className="pl-fixo"><span className="lb">Na fila do seu setor</span><span className="oq"><b>{naFila.length}</b> ainda sem responsável{urg(naFila) ? ` · ${urg(naFila)} ${urg(naFila) === 1 ? "urgente ou vencida" : "urgentes ou vencidas"}` : ""}</span><span className="ln" /></span></li>
              <li className="pl-calmo"><Link href="/providencias?v=outros" scroll={false}><span className="lb">Com a equipe</span><span className="oq"><b>{vPedi.length + vOutros.length}</b> em aberto, não dependem de você</span><span className="ln">Ver →</span></Link></li>
            </ul>
          )}
          {!lista ? null : visao === "situacao"
            ? <AbasPaisagem abas={abas} rotulo="Providências por situação" inicial={sp.ag ? "todas" : ""} />
            : corpo}
        </BuscaProvidencias>
      </div>
    </main>
  );
}
