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
import { EquipeEvento, PedirAcompanhar } from "@/components/Eventos";
import Link from "next/link";
import { addDays, ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import { FormProvidencia } from "@/components/Providencias";
import { AtualizarSozinha } from "@/components/mesa/AtualizarSozinha";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { CabPagina, LinhaAba } from "@/components/Paisagem";
import { distribuicao, prazos, primeira } from "@/lib/resumoAbas";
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

/** Faixa dos grandes eventos: botão para quem participa (e para o juiz); "pedir para acompanhar" para os demais. */
function FaixaEventos({ eventos, euNome, veTudo, hoje, rota, evAtivo = "" }: { eventos: Evento[]; euNome: string; veTudo: boolean; hoje: string; rota: string; evAtivo?: string }) {
  const grandes = eventos.filter((e) => e.grande && eventoAtivo(e, hoje));
  if (!grandes.length) return null;
  return (
    <div className="pv-eventos">
      <span className="rotulo" style={{ color: "var(--slate)", fontWeight: 600 }}>Grandes eventos</span>
      {grandes.map((e) => {
        const dentro = veTudo || participaDoEvento(e, euNome);
        const ativo = evAtivo === e.id;
        return dentro ? (
          <Link key={e.id} className={`pv-evento-btn${ativo ? " ativo" : ""}`} href={ativo ? rota : `${rota}?ev=${e.id}`} title={ativo ? "Apertar de novo desfaz a seleção" : `Ver só as providências de ${e.nome}`}>
            ⚖ {e.nome}{ativo ? <span className="tn"> ✕</span> : participaDoEvento(e, euNome) && !veTudo ? <span className="tn"> · você está na equipe</span> : null}
          </Link>
        ) : (
          <PedirAcompanhar key={e.id} id={e.id} nome={`⚖ ${e.nome}`} />
        );
      })}
    </div>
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
                {ev ? <>⚖ {ev.nome}{ev.data ? <span className="tn"> · {ev.data.split("-").reverse().join("/")}</span> : null}</> : g.rotulo}
                {ev && g.itens.length > 0 && (
                  <>
                    <span className="tn">{feitas} de {g.itens.length}</span>
                    <span className="pv-barra" aria-hidden><span style={{ width: `${Math.round((feitas / g.itens.length) * 100)}%` }} /></span>
                  </>
                )}
                {ev && !leitor && <EquipeEvento id={ev.id} criadoPor={ev.criadoPor} equipe={ev.equipe} pedidos={ev.pedidos} gerencia={eu.magistrado || eu.chefia || ev.criadoPor === euNome} nomes={nomes} />}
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

export default async function Providencias({ searchParams }: { searchParams: Promise<{ para?: string; ag?: string ; ev?: string }> }) {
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
  // Botão do evento apertado: mostra só as providências dele; apertar de novo desfaz (pedido de 11/12).
  const evSel = sp.ev ? eventos.find((e) => e.id === sp.ev && (veTudo || meusEventos.has(e.id))) : undefined;
  const visiveis = evSel ? vePorPapel.filter((p) => p.eventoId === evSel.id) : vePorPapel;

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
  const urgentes = fazer.filter((p) => p.urgente);
  const perto = fazer.filter((p) => !p.urgente && p.prazo && p.prazo <= amanha);
  const resto = fazer.filter((p) => !urgentes.includes(p) && !perto.includes(p));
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
    { id: "urgentes", titulo: "Urgentes", n: urgentes.length, resumo: urgentes.length ? primeira(urgentes, eu.nome) : "Nenhuma urgente.", alerta: prazos(urgentes, hoje), conteudo: linhas(urgentes) },
    { id: "prazo", titulo: "Prazo vencido ou até amanhã", n: perto.length, resumo: perto.length ? primeira(perto, eu.nome) : "Nada vencendo.", alerta: prazos(perto, hoje), conteudo: linhas(perto) },
    { id: "conferir", titulo: eu.magistrado || eu.chefia ? "Para conferir" : "Cumpridas, em conferência", n: conferir.length, resumo: conferir.length ? `Cumpridas por ${distribuicao(conferir)}` : "Nada aguardando conferência.", conteudo: linhas(conferir) },
    { id: "sem-responsavel", titulo: "Sem responsável", n: semResp.length, resumo: semResp.length ? `Na fila: ${distribuicao(semResp)}` : "Nenhuma, fora as urgentes e as com prazo.", conteudo: linhas(semResp) },
    { id: "equipe", titulo: "Com a equipe", n: equipeCom.length, resumo: equipeCom.length ? `Com ${distribuicao(equipeCom)}` : "Nada em andamento sem urgência.", conteudo: linhas(equipeCom) },
    {
      id: "todas", titulo: "Todas em aberto", n: abertas.length, resumo: "Agrupe por evento, processo, setor, pessoa ou situação", alerta: evSel ? `Só ${evSel.nome}` : undefined,
      conteudo: <><Chips rota="/providencias" ag={ag} filtro={filtro} /><CaixaAgrupada titulo="Todas em aberto" grupos={grupos} eventos={eventos} eu={eu} euNome={eu.nome} hoje={hoje} meusSetores={meusSetores} nomes={equipe || []} /></>,
    },
    {
      id: "encerradas", titulo: "Finalizadas e canceladas", n: encerradas.length, sempre: arquivados.length > 0,
      resumo: encerradas.length ? (encerradas.length > 30 ? "Abre as 30 mais recentes; as outras, pela busca" : `Última em ${(encerradas[0].alteradoEm || encerradas[0].em).slice(0, 5)}`) : "Nenhuma ainda.",
      conteudo: <>{linhas(encerradas.slice(0, 30), true)}{arquivados.length > 0 && <><h3 className="ap-sub">Eventos passados e arquivados</h3>{arquivados.map((e) => { const n = todas.filter((p) => p.eventoId === e.id).length; return <LinhaAba key={e.id} t={e.nome} d={[e.data && e.data.split("-").reverse().join("/"), e.processo, e.situacao === "encerrada" ? "arquivado" : "a data passou"].filter(Boolean).join(" · ")} v={n === 1 ? "1 providência" : `${n} providências`} />; })}</>}</>,
    },
    ...(veTudo ? [{ id: "interacoes", titulo: "Últimas movimentações", valor: <IconeRelogio size={36} />, resumo: "Quem pediu, cumpriu, comentou ou finalizou", conteudo: <UltimasInteracoes lista={visiveis} /> }] : []),
  ];

  return (
    <main className="pagina">
      <AtualizarSozinha />
      <CabPagina titulo="Providências" sub={`${abertas.length} em aberto ${evSel ? `no evento ${evSel.nome}` : veTudo ? "na unidade" : "entre as suas, as do seu setor e as dos seus eventos"}.`} />
      {erro}
      <FaixaEventos eventos={eventos} euNome={eu.nome} veTudo={veTudo} hoje={hoje} rota="/providencias" evAtivo={evSel?.id || ""} />
      <div className="mesa-main pag-abas">
        {evSel && !eu.visitante && (
          <div className="pv-caixa" style={{ padding: "10px 14px" }}>
            <EquipeEvento id={evSel.id} criadoPor={evSel.criadoPor} equipe={evSel.equipe} pedidos={evSel.pedidos} gerencia={eu.magistrado || eu.chefia || evSel.criadoPor === eu.nome} nomes={equipe || []} />
          </div>
        )}
        {!eu.visitante && (
          <details className="comp-novo">
            <summary className="btn btn-principal">Nova providência</summary>
            <FormProvidencia equipe={equipe || []} setores={setores} juizes={juizes} comandos={comandos} eventos={eventosForm} />
          </details>
        )}
        <BuscaProvidencias itens={visiveis} hoje={hoje} eventos={eventos.map((e) => ({ id: e.id, nome: e.nome }))} euNome={eu.nome} magistrado={eu.magistrado} leitor={eu.visitante} meusSetores={meusSetores} equipe={equipe || []}>
          <AbasPaisagem abas={abas} rotulo="Providências por situação" inicial={sp.ag ? "todas" : ""} />
        </BuscaProvidencias>
      </div>
    </main>
  );
}
