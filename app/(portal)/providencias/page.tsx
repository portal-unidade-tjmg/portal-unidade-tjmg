import type { Metadata } from "next";
import "../mesa/mesa.css";
import { requireUser } from "@/lib/user";
import { ehAssessorDoJuiz, perfil } from "@/lib/papel";
import { nomesEquipe, nomesJuizes } from "@/lib/tarefas";
import { setoresDe, setoresProvidencia } from "@/lib/pessoas";
import { aberta, comServidor, getProvidencias, type Providencia } from "@/lib/providencias";
import { eventoAtivo, getComandos, getEventos, participaDoEvento, type Evento } from "@/lib/eventos";
import { agruparProv, CRITERIOS, type Criterio } from "@/lib/agruparProv";
import { LinhaProv } from "@/components/LinhaProv";
import { EquipeEvento, PedirAcompanhar } from "@/components/Eventos";
import Link from "next/link";
import { ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import { FormProvidencia } from "@/components/Providencias";
import { AtualizarSozinha } from "@/components/mesa/AtualizarSozinha";
import { TituloPagina } from "@/components/TituloPagina";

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
  if (!eventos.length) return null;
  return (
    <section aria-labelledby="ult-int">
      <h2 id="ult-int" className="sec">Últimas interações no canal</h2>
      <div className="mesa-cartao">
        <ul className="mesa-lista mesa-feed">
          {eventos.map((e, i) => (
            <li key={i}>
              <b>{e.por || "—"}</b> {VERBO[e.situacao] || e.situacao} &quot;{e.titulo}&quot;
              {e.nota && e.nota !== "Pedido criado" ? <span> — {e.nota.slice(0, 90)}{e.nota.length > 90 ? "…" : ""}</span> : null}
              <span className="tn"> · {e.em}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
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
        <Link key={c} className={`pv-chip ${ag === c ? "ativa" : ""}`} href={`${rota}?ag=${c}${filtro ? `&para=${encodeURIComponent(filtro)}` : ""}`} aria-current={ag === c ? "page" : undefined}>
          {CRITERIOS[c]}
        </Link>
      ))}
    </div>
  );
}

/** A lista agrupada, em linhas fechadinhas. */
function CaixaAgrupada({ titulo, sub, grupos, eventos, eu, euNome, hoje, meusSetores, nomes }: {
  titulo: string; sub?: string; grupos: { chave: string; rotulo: string; itens: Providencia[] }[];
  eventos: Evento[]; eu: { magistrado: boolean; chefia: boolean; visitante: boolean }; euNome: string; hoje: string; meusSetores: string[]; nomes: string[];
}) {
  const nomeEv = new Map(eventos.map((e) => [e.id, e.nome]));
  const leitor = eu.visitante;
  return (
    <section className="pv-caixa" aria-label={titulo}>
      <div className="pv-caixa-topo">{titulo}{sub && <span className="sub-azul">{sub}</span>}</div>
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
    </section>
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
  const encerradas = visiveis.filter((p) => !aberta(p));
  const grupos = agruparProv(abertas, ag, eventos);
  const eventosForm = eventos.filter((e) => eventoAtivo(e, hoje)).map((e) => ({ id: e.id, nome: e.nome }));
  const chips = veTudo && !assessor
    ? [
        { n: abertas.length, t: "em aberto" },
        { n: abertas.filter((p) => p.setorDestino && !p.responsavel && p.situacao !== "cumprida").length, t: "sem responsável", tom: "terra" },
        { n: abertas.filter((p) => p.urgente).length, t: abertas.filter((p) => p.urgente).length === 1 ? "urgente" : "urgentes", tom: "terra" },
        { n: abertas.filter((p) => p.situacao === "cumprida").length, t: "para conferir", tom: "verde" },
      ]
    : [
        { n: visiveis.filter((p) => p.setorDestino && meusSetores.includes(p.setorDestino) && !p.responsavel && comServidor(p)).length, t: "na fila do setor", tom: "terra" },
        { n: visiveis.filter((p) => (p.para === eu.nome || p.responsavel === eu.nome) && comServidor(p)).length, t: "para mim" },
        ...(visiveis.some((p) => p.apoios.includes(eu.nome) && comServidor(p)) ? [{ n: visiveis.filter((p) => p.apoios.includes(eu.nome) && comServidor(p)).length, t: "em apoio", tom: "azul" }] : []),
        { n: visiveis.filter((p) => p.por === eu.nome && aberta(p)).length, t: "pedidas por mim", tom: "verde" },
      ];

  return (
    <main className="pagina">
      <AtualizarSozinha />
      <div className="mesa-topo">
        <div>
          <TituloPagina etq="Providências" a="Pedidos" b="entre os setores." />
          <p className="sub">
            {veTudo
              ? "O canal de providências da comarca: cada pedido numa linha, com o comando, o processo, o evento e de quem para quem — e você vê tudo por aqui."
              : "O canal de providências da comarca. Peça com um comando do catálogo, pendure no evento quando houver, e acompanhe tudo em linhas que abrem num clique."}
          </p>
        </div>
        <ul className="mesa-chips">
          {chips.map((c) => <li key={c.t} className={c.n && c.tom ? c.tom : ""}><b>{c.n}</b>{c.t}</li>)}
        </ul>
      </div>
      {erro}
      <FaixaEventos eventos={eventos} euNome={eu.nome} veTudo={veTudo} hoje={hoje} rota="/providencias" evAtivo={evSel?.id || ""} />
      <div className="mesa-main" style={{ marginTop: 14 }}>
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
        <Chips rota="/providencias" ag={ag} filtro={filtro} />
        <CaixaAgrupada
          titulo={`Em aberto — ${abertas.length}`}
          sub={evSel ? `só as do evento “${evSel.nome}” — aperte o botão do evento de novo para ver tudo` : veTudo ? "tudo da unidade" : "o que você vê: as suas, a fila do seu setor e os eventos de que participa"}
          grupos={grupos}
          eventos={eventos}
          eu={eu}
          euNome={eu.nome}
          hoje={hoje}
          meusSetores={meusSetores}
          nomes={equipe || []}
        />
        {encerradas.length > 0 && (
          <details className="mesa-encerradas">
            <summary>Finalizadas e canceladas ({Math.min(encerradas.length, 30)})</summary>
            <section className="pv-caixa">
              {agruparProv(encerradas.slice(0, 30), "ordem", eventos).flatMap((g) => g.itens).map((p) => (
                <LinhaProv key={p.id} p={p} hoje={hoje} eventoNome={new Map(eventos.map((e) => [e.id, e.nome])).get(p.eventoId) || ""} euNome={eu.nome} magistrado={eu.magistrado} podeMover={false} />
              ))}
            </section>
          </details>
        )}
        {(() => {
          const arquivados = eventos.filter((e) => !eventoAtivo(e, hoje) && (veTudo || participaDoEvento(e, eu.nome)));
          if (!arquivados.length) return null;
          return (
            <details className="mesa-encerradas">
              <summary>Eventos passados e arquivados ({arquivados.length})</summary>
              <section className="pv-caixa">
                {arquivados.map((e) => {
                  const n = todas.filter((p) => p.eventoId === e.id).length;
                  return (
                    <p key={e.id} className="sub" style={{ margin: "10px 14px" }}>
                      ⚖ <b>{e.nome}</b>{e.data ? ` · ${e.data.split("-").reverse().join("/")}` : ""}{e.processo ? ` · ${e.processo}` : ""} · {e.situacao === "encerrada" ? "arquivado" : "a data passou"} · {n === 0 ? "sem providências" : n === 1 ? "1 providência" : `${n} providências`} (nada se apaga; tudo segue no histórico)
                    </p>
                  );
                })}
              </section>
            </details>
          );
        })()}
        {veTudo && <UltimasInteracoes lista={visiveis} />}
      </div>
    </main>
  );
}
