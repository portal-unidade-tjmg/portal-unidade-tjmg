import type { Metadata } from "next";
import Link from "next/link";
import "./mesa.css";
import { requireUser } from "@/lib/user";
import { ehAssessorDoJuiz, ehMeuNome, perfil } from "@/lib/papel";
import { ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { demoMode } from "@/lib/config";
import { aberta, comOJuiz, comServidor, getProvidencias, ordenarProv, SITUACOES_PROV, type Providencia } from "@/lib/providencias";
import { getFichas, setoresDe, setoresProvidencia, type Ficha, substitutosAtivos, titularesDe } from "@/lib/pessoas";
import { getAudienciasPreparo, type AudienciaPreparo } from "@/lib/preparo";
import { getFila, getPauta, type Pedido } from "@/lib/dados";
import { getAvisos } from "@/lib/avisos";
import { getNotas } from "@/lib/notas";
import { NotasPessoais } from "@/components/NotasPessoais";
import { listarDespachos, type DespachoMarcado } from "@/lib/despachos";
import { aguardando, listarConferencia, rotuloAto, rotuloSistema, rotuloUrgencia } from "@/lib/conferencia";
import { nomesEquipe, nomesJuizes } from "@/lib/tarefas";
import { Vazio } from "@/components/Vazio";
import { FilaDoSetor } from "@/components/PainelProvidencias";
import { FormProvidencia, ProvidenciaItem } from "@/components/Providencias";
import { LinhaProv } from "@/components/LinhaProv";
import { PedirAcompanhar } from "@/components/Eventos";
import { eventoAtivo, getComandos, getEventos, participaDoEvento, type Evento } from "@/lib/eventos";
import { jaEncaminhada, vaiParaAssinatura } from "@/lib/assinatura-prov";
import { agruparProv, CRITERIOS, type Criterio } from "@/lib/agruparProv";
import { ListaConferencia } from "@/components/Conferencia";
import { BotaoAssinado } from "@/components/BotaoAssinado";
import { TituloPagina } from "@/components/TituloPagina";
import { AtualizarSozinha } from "@/components/mesa/AtualizarSozinha";
import { AbasMesa } from "@/components/mesa/AbasMesa";
import { DeslizarAssinado } from "@/components/mesa/DeslizarAssinado";
import { GraficoMesa } from "@/components/mesa/GraficoMesa";
import { getNumeros, rotuloMes } from "@/lib/numeros";

export const metadata: Metadata = { title: "Minha mesa" };
export const dynamic = "force-dynamic";

const br = (d: string) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "");
const dataIso = (s: string) => s.replace(/^(\d{2})\/(\d{2})\/(\d{4})(.*)$/, "$3-$2-$1$4");

function saudacao() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}
function diaLongo(d: string) {
  const s = new Date(d + "T12:00:00Z").toLocaleDateString("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

type Tom = "terra" | "verde" | "azul" | "ink";

/** Cartão simples da mesa (o que não é providência: preparo, assinatura, despacho, aviso). */
function Tarefa({ tom = "ink", badges, titulo, meta, acao }: { tom?: Tom; badges: { txt: string; tom?: "urgente" | "ok" | "info" }[]; titulo: string; meta?: string; acao?: React.ReactNode }) {
  const cls = (t?: string) => (t === "urgente" ? "s-atrasado" : t === "ok" ? "s-concluido" : t === "info" ? "s-andamento" : "s-pendente");
  return (
    <article className={`mesa-cartao ${tom === "ink" ? "" : tom}`}>
      <div className="comp-topo">
        {badges.map((b, i) => <span key={i} className={`comp-sit ${cls(b.tom)}`}>{b.txt}</span>)}
      </div>
      <div className="prov-desc">{titulo}</div>
      {meta && <div className="comp-rodape muted">{meta}</div>}
      {acao}
    </article>
  );
}

type ItemAgora = { k: string; el: React.ReactNode };
const chave = (urgente: boolean, prazo: string, em: string) => `${urgente ? 0 : 1}|${prazo || "9999-99-99"}|${dataIso(em)}`;

const addDiasYmd = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

/** Próximos 7 dias: prazos de providências e audiências a preparar. */
function MinhaSemana({ provs, preparo, hoje }: { provs: Providencia[]; preparo: AudienciaPreparo[]; hoje: string }) {
  const fim = new Date(hoje + "T12:00:00Z");
  fim.setUTCDate(fim.getUTCDate() + 7);
  const ate = fim.toISOString().slice(0, 10);
  const itens: { d: string; txt: string; urg: boolean }[] = [];
  for (const p of provs) {
    if (p.prazo && p.prazo <= ate && comServidor(p)) itens.push({ d: p.prazo, txt: p.descricao.slice(0, 48), urg: p.urgente || p.prazo <= hoje });
  }
  for (const x of preparo) {
    if (x.dia <= ate && x.prep.situacao !== "pronta") itens.push({ d: x.dia, txt: `Audiência: ${x.aud.title.slice(0, 40)}`, urg: x.alerta });
  }
  itens.sort((a, b) => a.d.localeCompare(b.d));
  if (!itens.length) return null;
  return (
    <section aria-labelledby="ms-sem">
      <h2 id="ms-sem" className="sec">Minha semana</h2>
      <div className="mesa-cartao">
        <ul className="mesa-lista">
          {itens.slice(0, 8).map((i, n) => (
            <li key={n}>
              <span>{i.txt}</span>
              <span className={`tn ${i.urg ? "" : "muted"}`} style={i.urg ? { color: "var(--urgent)", fontWeight: 700 } : undefined}>
                {i.d < hoje ? `venceu ${br(i.d)}` : i.d === hoje ? "hoje" : br(i.d)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Quadro da chefia: a carga do setor, pessoa a pessoa. Só a chefia do setor e o juiz veem. */
function QuadroCarga({ titulo, prefixo, provs, fichas, hoje }: { titulo: string; prefixo: string; provs: Providencia[]; fichas: Ficha[]; hoje: string }) {
  // "Secretaria" cobre também setores como "Secretaria Cível" e "Secretaria Criminal".
  const doPrefixo = (s: string) => s === prefixo || s.startsWith(prefixo + " ") || s.startsWith(prefixo + "/");
  const nomes = new Set(fichas.filter((f) => doPrefixo(f.setor)).map((f) => f.nome));
  const doSetor = provs.filter(
    (p) => comServidor(p) && (doPrefixo(p.setorDestino) || nomes.has(p.para) || nomes.has(p.responsavel)),
  );
  const semResp = doSetor.filter((p) => p.setorDestino && !p.responsavel);
  const porPessoa = new Map<string, { n: number; urg: number; venc: number }>();
  for (const p of doSetor) {
    const quem = p.responsavel || p.para;
    if (!quem) continue;
    const x = porPessoa.get(quem) || { n: 0, urg: 0, venc: 0 };
    x.n += 1;
    if (p.urgente) x.urg += 1;
    if (p.prazo && p.prazo <= hoje) x.venc += 1;
    porPessoa.set(quem, x);
  }
  const linhas = [...porPessoa.entries()].sort((a, b) => b[1].urg - a[1].urg || b[1].n - a[1].n);
  if (!semResp.length && !linhas.length) return null;
  return (
    <section aria-labelledby="ms-carga">
      <h2 id="ms-carga" className="sec">{titulo} — quem está com o quê <span className="muted" style={{ fontSize: 13, fontWeight: 500 }}>· só a chefia e o juiz veem</span></h2>
      <div className="mesa-cartao">
        <ul className="mesa-lista">
          {semResp.length > 0 && (
            <li>
              <span><b style={{ color: "var(--terra)" }}>Sem responsável</b> — {semResp.length} na fila do setor</span>
              <Link href="/providencias" style={{ fontSize: 13, fontWeight: 600 }}>ver a fila</Link>
            </li>
          )}
          {linhas.map(([nome, x]) => (
            <li key={nome}>
              <span><b>{nome.split(" ").slice(0, 2).join(" ")}</b> — {x.n} em aberto{x.urg > 0 ? `, ${x.urg} urgente${x.urg === 1 ? "" : "s"}` : ""}{x.venc > 0 ? `, ${x.venc} com prazo vencido` : ""}</span>
              <span className={`comp-sit ${x.urg || x.venc ? "s-atrasado" : "s-concluido"}`}>{x.urg || x.venc ? "atenção" : "em dia"}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Coluna da direita: os pedidos que eu fiz, compactos. */
function PedidasPorMim({ provs, eu }: { provs: Providencia[]; eu: { nome: string } }) {
  const minhas = ordenarProv(provs.filter((p) => p.por === eu.nome && aberta(p)));
  if (!minhas.length) return null;
  return (
    <section aria-labelledby="ms-pm">
      <h2 id="ms-pm" className="sec">Pedidas por mim</h2>
      {minhas.slice(0, 4).map((p) => (
        <div key={p.id} className="mesa-cartao verde">
          <div className="prov-desc" style={{ fontSize: 14.5 }}>{p.descricao.slice(0, 90)}{p.descricao.length > 90 ? "…" : ""}</div>
          <p className="sub" style={{ margin: "6px 0 0" }}>
            {p.para ? <>Para <b>{p.para.split(" ")[0]}</b></> : <>Setor: <b>{p.setorDestino}</b>{p.responsavel ? <> · assumida por <b>{p.responsavel.split(" ")[0]}</b></> : " · ninguém assumiu ainda"}</>}
            {" · "}{SITUACOES_PROV[p.situacao].toLowerCase()}
          </p>
          <p className="sub" style={{ margin: "6px 0 0" }}><Link href="/providencias">Ver a conversa</Link></p>
        </div>
      ))}
    </section>
  );
}

function DeOndeVem({ texto }: { texto: string }) {
  return (
    <div className="mesa-cartao">
      <b style={{ fontSize: 14 }}>De onde vem cada coisa</b>
      <p className="sub">{texto}</p>
    </div>
  );
}

/** Faixa dos grandes eventos (Providências 3.0): botão como os atalhos, para quem está dentro. */
function FaixaEventos({ eventos, provs, euNome, veTudo, chefia = false, leitor = false, hoje, evAtivo = "" }: { eventos: Evento[]; provs: Providencia[]; euNome: string; veTudo: boolean; chefia?: boolean; leitor?: boolean; hoje: string; evAtivo?: string }) {
  const grandes = eventos.filter((e) => e.grande && eventoAtivo(e, hoje));
  if (!grandes.length) return null;
  return (
    <div className="pv-eventos" style={{ marginBottom: 14 }}>
      <span style={{ color: "var(--slate)", fontWeight: 600 }}>Grandes eventos</span>
      {grandes.map((e) => {
        const dentro = veTudo || chefia || participaDoEvento(e, euNome);
        const doEv = provs.filter((p) => p.eventoId === e.id);
        const feitas = doEv.filter((p) => !comServidor(p)).length;
        const ativo = evAtivo === e.id;
        return dentro ? (
          <Link key={e.id} className={`pv-evento-btn${ativo ? " ativo" : ""}`} href={ativo ? "/mesa" : `/mesa?ev=${e.id}`} title={ativo ? "Apertar de novo desfaz a seleção" : `Abrir a caixa do evento ${e.nome} aqui na mesa`}>
            ⚖ {e.nome}{doEv.length ? ` · ${feitas}/${doEv.length}` : ""}{ativo ? <span className="tn"> ✕</span> : !veTudo && participaDoEvento(e, euNome) ? <span className="tn"> · você está na equipe</span> : null}
          </Link>
        ) : leitor ? null : (
          <PedirAcompanhar key={e.id} id={e.id} nome={`⚖ ${e.nome}`} />
        );
      })}
    </div>
  );
}

/** Caixa do evento na mesa: abre quando o botão do grande evento está apertado; o mesmo botão fecha. */
function CaixaEvento({ e, provs, hoje, euNome, magistrado, podeMover, meusSetores, equipe = [] }: { e: Evento; provs: Providencia[]; hoje: string; euNome: string; magistrado: boolean; podeMover: boolean; meusSetores: string[]; equipe?: string[] }) {
  const doEv = ordenarProv(provs.filter((p) => p.eventoId === e.id));
  const feitas = doEv.filter((p) => !comServidor(p)).length;
  // Finalizada ou cancelada sai da mesa; segue na conta do evento e no histórico, em Providências.
  const naMesa = doEv.filter(aberta);
  return (
    <section className="pv-caixa" aria-label={`Evento ${e.nome}`} id={`ev-${e.id}`}>
      <div className="pv-caixa-topo pv-ev-topo">
        ⚖ {e.nome} — tudo do evento
        <span className="tn sub-azul">{doEv.length ? `${feitas} de ${doEv.length}` : "sem providências ainda"}</span>
        {doEv.length > 0 && <span className="pv-barra" aria-hidden><span style={{ width: `${Math.round((feitas / Math.max(doEv.length, 1)) * 100)}%` }} /></span>}
        <span className="sub-azul">equipe: {e.equipe.map((n) => n.split(" ")[0]).join(", ") || e.criadoPor.split(" ")[0]}</span>
      </div>
      {doEv.length === 0 && <Vazio>Nenhuma providência pendurada neste evento ainda — o formulário de Providências tem o campo Evento.</Vazio>}
      {doEv.length > 0 && naMesa.length === 0 && <Vazio tom="ok">Tudo deste evento foi encerrado. O histórico fica em Providências.</Vazio>}
      {naMesa.map((p) => (
        <LinhaProv key={p.id} p={p} hoje={hoje} mostrarEvento={false} euNome={euNome} magistrado={magistrado} equipe={equipe} podeMover={podeMover && (magistrado || p.para === euNome || p.responsavel === euNome || p.por === euNome)} podeAssumir={!magistrado && podeMover && comServidor(p) && Boolean(p.setorDestino) && !p.responsavel && meusSetores.includes(p.setorDestino)} />
      ))}
    </section>
  );
}

/** Painel da unidade inteira (só o juiz — e o visitante, em leitura): quem está com o quê, por setor. */
function CargaUnidade({ provs, fichas, hoje, aberto = false }: { provs: Providencia[]; fichas: Ficha[]; hoje: string; aberto?: boolean }) {
  const ordem = ["Gabinete", "Secretaria", "Secretaria Cível", "Secretaria Criminal", "Contadoria", "CEJUSC", "Apoio", "Administrativo"];
  const setoresExistentes = [...new Set(fichas.map((f) => f.setor))].filter((s) => s && !/^ju[ií]z$/i.test(s));
  const setores = [...ordem.filter((s) => setoresExistentes.includes(s)), ...setoresExistentes.filter((s) => !ordem.includes(s))];
  const abertas = provs.filter(comServidor);
  if (!setores.length) return null;
  return (
    <section aria-labelledby="ms-unidade">
      <details className="pv-caixa" open={aberto}>
        <summary className="pv-caixa-topo" id="ms-unidade" style={{ cursor: "pointer" }}>
          Unidade — quem está com o quê
          <span className="sub-azul">· {abertas.length} em aberto · só você vê a unidade inteira</span>
        </summary>
        <div className="pv-unidade">
          {setores.map((s) => {
            const gente = fichas.filter((f) => f.setor === s);
            const nomes = new Set(gente.map((f) => f.nome));
            const fila = abertas.filter((p) => p.setorDestino === s && !p.responsavel);
            const porPessoa = gente.map((f) => {
              const delas = abertas.filter((p) => p.para === f.nome || p.responsavel === f.nome);
              return { nome: f.nome, n: delas.length, urg: delas.some((p) => p.urgente || (p.prazo && p.prazo <= hoje)), top: delas[0] };
            }).sort((a, b) => Number(b.urg) - Number(a.urg) || b.n - a.n);
            const comCarga = porPessoa.filter((x) => x.n > 0);
            const livres = porPessoa.filter((x) => x.n === 0).map((x) => x.nome.split(" ")[0]);
            const total = comCarga.reduce((acc, x) => acc + x.n, 0) + fila.length;
            void nomes;
            return (
              <div key={s}>
                <h3><span>{s}</span><span>{total}</span></h3>
                {fila.length > 0 && (
                  <div className="pessoa" style={{ background: fila.some((p) => p.urgente) ? "#FBEAE7" : "#FDF6E7" }}>
                    <b>Fila do setor</b> · {fila.length} sem responsável{fila.some((p) => p.urgente) ? <b style={{ color: "var(--urgent)" }}> · urgente</b> : null}
                  </div>
                )}
                {comCarga.slice(0, 4).map((x) => (
                  <div key={x.nome} className="pessoa">
                    <b>{x.nome.split(" ").slice(0, 2).join(" ")}</b> · {x.n}
                    {x.top && <span className="tn">{(x.top.comando || x.top.descricao.slice(0, 40)) + " — " + SITUACOES_PROV[x.top.situacao].toLowerCase()}</span>}
                  </div>
                ))}
                {livres.length > 0 && <div className="pessoa"><span className="livre">livres:</span> <span className="tn" style={{ display: "inline" }}>{livres.slice(0, 8).join(", ")}{livres.length > 8 ? "…" : ""}</span></div>}
              </div>
            );
          })}
        </div>
      </details>
    </section>
  );
}

/** Uma caixa do painel de providências do juiz (15/12/2026): título, contagem e as linhas que abrem. */
function CaixaProv({ id, titulo, sub, vazio, lista, hoje, euNome, leitor, equipe, meusSetores, nomeEv }: { id: string; titulo: string; sub: string; vazio: string; lista: Providencia[]; hoje: string; euNome: string; leitor: boolean; equipe: string[]; meusSetores: string[]; nomeEv: Map<string, string> }) {
  return (
    <div className="pv-caixa" role="region" aria-labelledby={id}>
      <h3 className="pv-caixa-topo" id={id} style={{ margin: 0 }}>{titulo} — {lista.length}<span className="sub-azul">{sub}</span></h3>
      {lista.length === 0 && <p className="sub" style={{ margin: 0, padding: "12px 16px" }}>{vazio}</p>}
      {lista.map((p) => (
        <LinhaProv key={p.id} p={p} hoje={hoje} eventoNome={nomeEv.get(p.eventoId) || ""} euNome={euNome} magistrado={!leitor} equipe={equipe} podeMover={!leitor} podeAssumir={!leitor && comServidor(p) && Boolean(p.setorDestino) && !p.responsavel && meusSetores.includes(p.setorDestino)} />
      ))}
    </div>
  );
}

/** Canal — painel consolidado (10/12; linhas fechadinhas e agrupamentos desde 11/12):
    cada pedido numa linha que abre com a conversa, agrupado pelo critério dos chips. */
function CanalConsolidado({ provs, demais, eventos, hoje, euNome, meusSetores = [], leitor = false, ag, equipe = [], magistrado = true }: { magistrado?: boolean; provs: Providencia[]; demais: Providencia[]; eventos: Evento[]; hoje: string; euNome: string; meusSetores?: string[]; leitor?: boolean; ag: Criterio; equipe?: string[] }) {
  // O que está com o juiz, o que ele pediu e o que espera a conferência dele têm caixa própria, acima; aqui ficam as demais.
  const abertas = demais;
  const d = new Date(hoje + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - 7);
  const desde = d.toISOString().slice(0, 10);
  const encerradas = provs
    .filter((p) => (p.situacao === "finalizada" || p.situacao === "cancelada") && dataIso(p.alteradoEm || p.em).slice(0, 10) >= desde)
    .sort((a, b) => dataIso(b.alteradoEm || b.em).localeCompare(dataIso(a.alteradoEm || a.em)));
  if (!abertas.length && !encerradas.length) return null;
  const grupos = agruparProv(abertas, ag, eventos);
  const nomeEv = new Map(eventos.map((e) => [e.id, e.nome]));
  return (
    <section aria-labelledby="ms-canal">
      <h2 id="ms-canal" className="sec">Demais providências da unidade</h2>
      <p className="sub">Cada pedido numa linha; abra para ver a conversa. <Link href="/providencias">Ver tudo em Providências</Link></p>
      <div className="pv-chips" style={{ margin: "0 0 10px" }}>
        <span className="rotulo">Agrupar por:</span>
        {(Object.keys(CRITERIOS) as Criterio[]).map((c) => (
          <Link key={c} className={`pv-chip ${ag === c ? "ativa" : ""}`} href={`/mesa?ag=${c}#${magistrado ? "providencias" : "ms-canal"}`} scroll={false}>{CRITERIOS[c]}</Link>
        ))}
      </div>
      <div className="pv-caixa" style={{ borderTop: "3px solid var(--ink)" }}>
        {grupos.map((g) => {
          const ev = eventos.find((e) => e.id === g.chave);
          const doEv = ev ? provs.filter((p) => p.eventoId === ev.id) : [];
          const feitas = doEv.filter((p) => !comServidor(p)).length;
          return (
            <div key={g.chave || "unico"}>
              {g.rotulo && (
                <div className="pv-grupo-rotulo pv-ev-topo">
                  {ev ? <>⚖ {ev.nome}{ev.data ? <span className="tn"> · {ev.data.split("-").reverse().join("/")}</span> : null}</> : g.rotulo}
                  {ev && <span className="tn">{feitas} de {doEv.length} · equipe: {ev.equipe.slice(0, 4).map((n) => n.split(" ")[0]).join(", ")}{ev.equipe.length > 4 ? "…" : ""}</span>}
                </div>
              )}
              {g.itens.map((p) => (
                <LinhaProv key={p.id} p={p} hoje={hoje} eventoNome={ev ? "" : nomeEv.get(p.eventoId) || ""} euNome={euNome} magistrado={magistrado && !leitor} equipe={equipe} podeMover={!leitor && (magistrado || p.por === euNome)} podeAssumir={!leitor && Boolean(p.setorDestino) && !p.responsavel && meusSetores.includes(p.setorDestino)} />
              ))}
            </div>
          );
        })}
      </div>
      {encerradas.length > 0 && (
        <details className="mesa-encerradas">
          <summary>Encerradas nos últimos 7 dias ({encerradas.length})</summary>
          <div className="mesa-cartao verde">
            <ul className="mesa-lista">
              {encerradas.slice(0, 12).map((p) => (
                <li key={p.id}>
                  <span><b>{p.descricao.slice(0, 70)}{p.descricao.length > 70 ? "…" : ""}</b> — {SITUACOES_PROV[p.situacao].toLowerCase()}{p.alteradoPor ? ` por ${p.alteradoPor.split(" ")[0]}` : ""}</span>
                  <span className="tn muted">{(p.alteradoEm || p.em).slice(0, 5)}</span>
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
    </section>
  );
}

export default async function MinhaMesa({ searchParams }: { searchParams: Promise<{ ag?: string; ev?: string }> }) {
  const u = await requireUser();
  const eu = await perfil(u);
  const hoje = ymd();
  const [provsT, setoresMeus, preparoT, fichasT, notasT, eventosT, sp, equipeT] = await Promise.all([
    seguro(getProvidencias()),
    setoresDe(u.email),
    seguro(getAudienciasPreparo()),
    seguro(getFichas()),
    seguro(getNotas(u.email)),
    seguro(getEventos()),
    searchParams,
    eu.magistrado ? seguro(nomesEquipe()) : Promise.resolve(null),
  ]);
  const equipe = equipeT || [];
  // O juiz sempre recebe o que é pedido ao setor "Juiz", mesmo que a ficha dele esteja com outro e-mail.
  const meusSetores = eu.magistrado ? [...new Set([...setoresMeus, "Juiz"])] : setoresMeus;
  const eventos = eventosT || [];
  const ag: Criterio = sp.ag && sp.ag in CRITERIOS ? (sp.ag as Criterio) : "evento";
  // Botão do grande evento apertado: abre a caixa do evento na mesa; apertar de novo desfaz (pedido de 11/12).
  const evSel = sp.ev ? eventos.find((e) => e.id === sp.ev) : undefined;
  const notas = notasT || [];
  const provs = provsT || [];
  const preparo = preparoT?.lista || [];
  const fichas = fichasT || [];
  const fichaMinha = fichas.find((f) => f.email.trim().toLowerCase() === u.email.toLowerCase());
  const chefeContadoria = !eu.magistrado && !eu.chefia && /chefe de contadoria/i.test(`${fichaMinha?.cargo || ""} ${fichaMinha?.perfil || ""}`);
  const cab = (sub: string) => (
    <div>
      <TituloPagina etq="Minha mesa" a="Tudo o que pede você," b="numa tela só." />
      <p className="sub">{saudacao()}, {eu.nome.split(" ")[0]} — {diaLongo(hoje)}. {sub}</p>
    </div>
  );
  const erro = !provsT && <Vazio tom="erro">Não foi possível ler as providências agora. Tente de novo em alguns minutos.</Vazio>;

  /* ---------------- Mesa do magistrado (o juiz visitante vê a mesma mesa, em leitura) ---------------- */
  if (eu.magistrado || eu.visitante) {
    const leitor = eu.visitante;
    const [filaT, avisosT, pautaT, numerosT, meu, comandosT, setoresT, juizes] = await Promise.all([
      seguro(getFila(0)), seguro(getAvisos()), seguro(getPauta(hoje, 1)), seguro(getNumeros()),
      ehMeuNome(u, eu.nome), seguro(getComandos()), setoresProvidencia(), nomesJuizes(),
    ]);
    const fila = filaT?.pedidos || [];
    const urgentes = fila.filter((p) => p.cor === "urgente");
    // Painel de providências (15/12/2026): cada pedido aberto cai em uma caixa só.
    const minhasJuiz = leitor ? [] : ordenarProv(provs.filter((p) => comOJuiz(p, meu)));
    // O que o próprio juiz cumpriu a pedido de outra pessoa é ela quem confere.
    const conferir = ordenarProv(provs.filter((p) => p.situacao === "cumprida" && !(meu(p.responsavel || p.para) && !meu(p.por))));
    const pedidasJuiz = leitor ? [] : ordenarProv(provs.filter((p) => meu(p.por) && comServidor(p) && !minhasJuiz.includes(p)));
    const emCaixa = new Set([...minhasJuiz, ...conferir, ...pedidasJuiz]);
    const demais = ordenarProv(provs.filter((p) => aberta(p) && !emCaixa.has(p)));
    const nomeEv = new Map(eventos.map((e) => [e.id, e.nome]));
    const caixa = { hoje, euNome: eu.nome, leitor, equipe, meusSetores, nomeEv };
    const avisosPend = (avisosT || []).filter((a) => a.situacao === "pendente");
    const despachosT: DespachoMarcado[] | null = demoMode
      ? [
          { id: "d1", titulo: "Despacho – Dra. Fulana de Tal (OAB 123.456)", inicio: new Date().toISOString(), fim: "", email: "", processo: "5000123-45.2026.8.13.0000", descricao: "" },
          { id: "d2", titulo: "Despacho – Dr. Beltrano Souza (OAB 234.567)", inicio: new Date(Date.now() + 2 * 864e5).toISOString(), fim: "", email: "", processo: "0002211-11.2026.8.13.0000", descricao: "" },
          { id: "d3", titulo: "Despacho – Dra. Ciclana Lima (OAB 345.678)", inicio: new Date(Date.now() + 5 * 864e5).toISOString(), fim: "", email: "", processo: "", descricao: "" },
        ]
      : await seguro(listarDespachos());
    const despHoje = (despachosT || []).filter((d) => d.inicio.slice(0, 10) === new Date().toISOString().slice(0, 10));
    const pautaHoje = pautaT?.dias?.[0]?.audiencias || [];
    const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
    // Os despachos agendados pela advocacia também na mesa, não só na área do magistrado.
    const diaSP = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
    const despachosProximos = (despachosT || [])
      .filter((d) => diaSP(d.inicio) >= hoje)
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .slice(0, 6);
    const rotuloDesp = (iso: string) => {
      const d = diaSP(iso);
      if (d === hoje) return `hoje ${hora(iso)}`;
      const dia = new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit" });
      return `${dia} ${hora(iso)}`;
    };

    // Ordem do dia: a caixa da fila de assinaturas entra na posição do pedido mais urgente (réu preso = 1);
    // despacho de hoje (3); avisos por último (6). A conferência das cumpridas fica no painel consolidado do canal.
    const agora: ItemAgora[] = [];
    // A fila inteira fica na aba "Assinar" (com o botão de deslizar); no "Agora", só o primeiro da fila.
    const pedidos = fila.slice(0, 40) as Pedido[];
    if (pedidos.length) {
      const p0 = pedidos[0];
      agora.push({
        k: `${p0.prioridade}|1|a`,
        el: (
          <Tarefa
            key="fila"
            tom={urgentes.length ? "terra" : "ink"}
            badges={[{ txt: "1 · Assinar primeiro", tom: p0.cor === "urgente" ? "urgente" : undefined }, { txt: p0.urgencia || "Normal" }, { txt: p0.sistema }]}
            titulo={p0.ato}
            meta={`Pedido por ${p0.servidor} · ${p0.processo} · ${p0.recebido}${pedidos.length > 1 ? ` · e mais ${pedidos.length - 1} na fila` : ""}`}
            acao={<a href="#assinar" className="btn btn-principal btn-p">Ir assinar</a>}
          />
        ),
      });
    }
    // Providências pedidas AO juiz (por servidor, direto ou pelo setor "Juiz"): entram no Agora dele.
    for (const p of minhasJuiz.slice(0, 8)) {
      agora.push({ k: `${p.urgente ? 2 : 4}|2|${dataIso(p.em)}`, el: <ProvidenciaItem key={p.id} p={p} hoje={hoje} podeMover={!leitor} magistrado={!leitor} euNome={eu.nome} equipe={equipe} podeAssumir={!leitor && Boolean(p.setorDestino) && !p.responsavel} /> });
    }
    for (const d of despHoje) {
      agora.push({
        k: `3|0|${d.inicio}`,
        el: <Tarefa key={d.id} tom="azul" badges={[{ txt: `hoje, ${hora(d.inicio)}`, tom: "info" }, { txt: "despacho com advogado" }]} titulo={d.titulo} meta={d.processo ? `Processo ${d.processo}` : undefined} acao={leitor ? undefined : <p className="sub" style={{ margin: 0 }}><Link href="/magistrado">Ver na área do magistrado</Link></p>} />,
      });
    }
    if (avisosPend.length) {
      agora.push({
        k: `6|9|z`,
        el: <Tarefa key="avisos" badges={[{ txt: `${avisosPend.length} aviso${avisosPend.length === 1 ? "" : "s"} a validar` }]} titulo={avisosPend.map((a) => `"${a.titulo}"`).join(" · ").slice(0, 120)} acao={leitor ? undefined : <p className="sub" style={{ margin: 0 }}><Link href="/magistrado">Validar na área do magistrado</Link></p>} />,
      });
    }
    agora.sort((a, b) => a.k.localeCompare(b.k));

    return (
      <main className="pagina">
        <AtualizarSozinha />
        <div className="mesa-topo">
          {cab(leitor ? "Visão de leitura do juiz visitante — você acompanha a unidade, sem alterar nada." : "Tudo o que espera a sua decisão, na ordem.")}
          <ul className="mesa-chips">
            <li className={urgentes.length ? "terra" : ""}><a href="#assinar"><b>{fila.length}</b>assinatura{fila.length === 1 ? "" : "s"}{urgentes.length ? ` (${urgentes.length} urgente${urgentes.length === 1 ? "" : "s"})` : ""}</a></li>
            <li className={conferir.length ? "verde" : ""}><a href="#providencias"><b>{conferir.length}</b>para conferir</a></li>
            {!leitor && <li className={minhasJuiz.length ? "terra" : ""}><a href="#providencias"><b>{minhasJuiz.length}</b>providência{minhasJuiz.length === 1 ? "" : "s"} comigo</a></li>}
            <li><b>{avisosPend.length}</b>aviso{avisosPend.length === 1 ? "" : "s"} a validar</li>
            <li className="azul"><b>{despHoje.length}</b>despacho{despHoje.length === 1 ? "" : "s"} hoje</li>
          </ul>
        </div>
        {erro}
        <FaixaEventos eventos={eventos} provs={provs} euNome={eu.nome} veTudo leitor={leitor} hoje={hoje} evAtivo={evSel?.id || ""} />
        <div className="mesa-grid">
          <div className="mesa-main">
            {evSel && <CaixaEvento e={evSel} provs={provs} hoje={hoje} euNome={eu.nome} magistrado podeMover={!leitor} meusSetores={meusSetores} equipe={equipe} />}
            <AbasMesa
              abas={[
                {
                  id: "agora",
                  rotulo: "Agora",
                  conteudo: (
                    <section aria-labelledby="ms-agora">
                      <h2 id="ms-agora" className="sr-only">Agora — na ordem</h2>
                      {agora.length === 0 && <Vazio tom="ok">Nada esperando a sua decisão. Bom sinal.</Vazio>}
                      {agora.map((i) => i.el)}
                    </section>
                  ),
                },
                {
                  id: "assinar",
                  rotulo: "Assinar",
                  n: fila.length,
                  urg: urgentes.length > 0,
                  conteudo: (
                    <section aria-labelledby="ms-assinar">
                      <h2 id="ms-assinar" className="sr-only">Fila de assinaturas</h2>
                      {leitor && <p className="sub mesa-painel-sub">Visão de leitura.</p>}
                      {!filaT && <Vazio tom="erro">Não foi possível ler a fila agora.</Vazio>}
                      {filaT && pedidos.length === 0 && <Vazio tom="ok">Nenhum pedido pendente. Tudo assinado.</Vazio>}
                      {pedidos.length > 0 && (
                        <div className={`mesa-cartao ${urgentes.length ? "terra" : ""}`}>
                          <ul className="mesa-fila">
                            {pedidos.map((p) => (
                              <li key={`${p.recebido}-${p.processo}`}>
                                <div className="mesa-fila-info">
                                  <div className="comp-topo">
                                    <span className={`comp-sit ${p.cor === "urgente" ? "s-atrasado" : p.cor === "hoje" ? "s-pendente" : ""}`}>{p.urgencia || "Normal"}</span>
                                    <span className="comp-sit">{p.sistema}</span>
                                  </div>
                                  <div className="prov-desc" style={{ fontSize: 15 }}>{p.ato}</div>
                                  <div className="comp-rodape muted" style={{ margin: 0 }}>Pedido por {p.servidor} · <span className="mono">{p.processo}</span> · {p.recebido}</div>
                                </div>
                                {!leitor && <DeslizarAssinado recebido={p.recebido} processo={p.processo} ato={p.ato} />}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  ),
                },
                {
                  id: "providencias",
                  rotulo: "Providências",
                  n: minhasJuiz.length + conferir.length,
                  urg: minhasJuiz.some((p) => p.urgente || (p.prazo && p.prazo <= hoje)),
                  conteudo: (
                    <>
                      {!leitor && (
                        <details className="comp-novo">
                          <summary className="btn btn-principal">Nova providência</summary>
                          <FormProvidencia equipe={equipe} setores={setoresT} juizes={juizes} comandos={comandosT || []} eventos={eventos.filter((e) => eventoAtivo(e, hoje)).map((e) => ({ id: e.id, nome: e.nome }))} />
                        </details>
                      )}
                      {!leitor && <CaixaProv id="pj-comigo" titulo="Com você" sub="o que a equipe pediu a você" vazio="Ninguém pediu nada a você." lista={minhasJuiz} {...caixa} />}
                      <CaixaProv id="pj-conf" titulo="Para conferir" sub="cumpridas: finalize ou reabra" vazio="Nada aguardando conferência." lista={conferir} {...caixa} />
                      {!leitor && <CaixaProv id="pj-pedidas" titulo="Pedidas por você" sub="ainda com a equipe" vazio="Nenhum pedido seu em aberto." lista={pedidasJuiz} {...caixa} />}
                      <CanalConsolidado provs={provs} demais={demais} eventos={eventos} hoje={hoje} euNome={eu.nome} meusSetores={meusSetores} leitor={leitor} ag={ag} equipe={equipe} />
                    </>
                  ),
                },
                {
                  id: "unidade",
                  rotulo: "Unidade",
                  conteudo: (
                    <>
                      <p className="sub mesa-painel-sub">Quem está com o quê, por setor. Só você vê a unidade inteira.</p>
                      <CargaUnidade provs={provs} fichas={fichas} hoje={hoje} aberto />
                    </>
                  ),
                },
                {
                  id: "numeros",
                  rotulo: "Números",
                  conteudo: (
                    <section aria-labelledby="ms-num">
                      <h2 id="ms-num" className="sr-only">Números do TJMG</h2>
                      <p className="sub mesa-painel-sub">Do painel do TJMG, coletados toda semana. <Link href="/numeros">Todos os números</Link></p>
                      <div className="mesa-cartao">
                        <GraficoMesa
                          meses={(numerosT?.meses || []).map((m) => ({ mes: m.mes, rot: rotuloMes(m.mes), pendentes: m.pendentes, conclusos: m.conclusosDecisao + m.conclusosJulgamento, baixados: m.baixados, casosNovos: m.casosNovos }))}
                        />
                      </div>
                    </section>
                  ),
                },
              ]}
            />
          </div>
          <aside className="mesa-lado">
            {pautaHoje.length > 0 && (
              <section aria-labelledby="ms-pauta">
                <h2 id="ms-pauta" className="sec">Pauta de hoje</h2>
                <div className="mesa-cartao azul">
                  <ul className="mesa-lista">
                    {pautaHoje.map((a) => <li key={a.id}><span>{a.title}</span><b className="tn">{hora(a.start.toISOString())}</b></li>)}
                  </ul>
                </div>
              </section>
            )}
            {despachosProximos.length > 0 && (
              <section aria-labelledby="ms-desp">
                <h2 id="ms-desp" className="sec">Despachos com advogados</h2>
                <div className="mesa-cartao azul">
                  <ul className="mesa-lista">
                    {despachosProximos.map((d) => (
                      <li key={d.id}>
                        <span>{d.titulo.replace(/^Despacho\s*[–-]\s*/, "")}{d.processo ? <span className="muted tn"> · {d.processo}</span> : null}</span>
                        <b className="tn">{rotuloDesp(d.inicio)}</b>
                      </li>
                    ))}
                  </ul>
                  {!leitor && <p className="sub" style={{ margin: "10px 0 0" }}><Link href="/magistrado">Ver na área do magistrado</Link></p>}
                </div>
              </section>
            )}
            <NotasPessoais notas={notas} hoje={hoje} />
            <DeOndeVem texto="Em Agora, o que espera você, na ordem; em Assinar, a fila de assinaturas; em Providências, o que pediram a você, o que falta conferir, o que você pediu e as demais da unidade. As anotações pessoais só você vê." />
          </aside>
        </div>
      </main>
    );
  }

  /* ---------------- Mesa do servidor (e das chefias) ---------------- */
  const minhas = ordenarProv(provs.filter((p) => (p.para === eu.nome || p.responsavel === eu.nome) && comServidor(p)));
  // O assessor do juiz acompanha as providências da unidade inteira (15/12/2026); age só nas dele e nas que pediu.
  const assessor = await ehAssessorDoJuiz(u);
  const meuPreparo = preparo.filter((x) => x.prep.responsavel === eu.nome && x.prep.situacao !== "pronta");
  const paraHoje = minhas.filter((p) => p.urgente || (p.prazo && p.prazo <= hoje)).length;
  const filaSetor = provs.filter((p) => p.setorDestino && meusSetores.includes(p.setorDestino) && !p.responsavel && comServidor(p)).length;
  const pedidasPorMim = provs.filter((p) => p.por === eu.nome && aberta(p)).length;
  const emApoio = ordenarProv(provs.filter((p) => p.apoios.includes(eu.nome) && p.para !== eu.nome && p.responsavel !== eu.nome && comServidor(p)));
  // Minutas cumpridas cujo pedido de assinatura ainda não saiu (15/12/2026).
  const prontas = ordenarProv(provs.filter((p) => p.situacao === "cumprida" && (p.para === eu.nome || p.responsavel === eu.nome) && vaiParaAssinatura(p)));
  // As encaminhadas hoje ficam à vista, como confirmação.
  const minutas = prontas.filter((p) => !jaEncaminhada(p) || dataIso(p.alteradoEm).slice(0, 10) === hoje);
  const nFalta = minutas.filter((p) => !jaEncaminhada(p)).length;
  const jaNaMesa = new Set([...minhas, ...emApoio, ...minutas, ...provs.filter((p) => p.setorDestino && meusSetores.includes(p.setorDestino) && !p.responsavel)]);
  const daUnidade = assessor ? ordenarProv(provs.filter((p) => aberta(p) && !jaNaMesa.has(p))) : [];
  // Substitutos (14/12/2026): as providências dos colegas que a pessoa substitui aparecem sempre, e ela pode concluí-las.
  const substAtivo = substitutosAtivos(fichas);
  const substituo = titularesDe(eu.nome, fichas).map((x) => ({
    ...x,
    provs: ordenarProv(provs.filter((p) => aberta(p) && comServidor(p) && (p.responsavel || p.para) === x.titular.nome)),
  }));
  const nSubst = substituo.reduce((a, x) => a + x.provs.length, 0);

  const agora: ItemAgora[] = minhas.map((p) => ({ k: chave(p.urgente, p.prazo, p.em), el: <ProvidenciaItem key={p.id} p={p} hoje={hoje} podeMover magistrado={false} mostrarPara={false} euNome={eu.nome} /> }));
  // preparo: cada marco que vence hoje ou está atrasado vira um item; a 7 dias, a audiência não pronta também
  for (const x of meuPreparo) {
    const abrir = <p className="sub" style={{ margin: 0 }}><Link href="/pauta/preparo?ver=minhas">Abrir o preparo desta audiência</Link></p>;
    const meta = `${x.aud.proc ? `Processo ${x.aud.proc} · ` : ""}audiência ${br(x.dia)}`;
    for (const m of x.marcosAgora) {
      const venc = addDiasYmd(x.dia, -m.d);
      agora.push({
        k: `${m.atraso ? 0 : 1}|${venc}|p${m.d}`,
        el: <Tarefa key={`${x.prep.id}-${m.d}`} tom="azul" badges={[{ txt: m.atraso ? `atrasado desde ${br(venc)}` : "vence hoje", tom: m.atraso ? "urgente" : "info" }, { txt: `preparo · D−${m.d}` }]} titulo={m.alerta} meta={meta} acao={abrir} />,
      });
    }
    if (!x.marcosAgora.length && x.alerta) {
      agora.push({
        k: `0|${x.dia}|p`,
        el: <Tarefa key={x.prep.id} tom="azul" badges={[{ txt: `audiência em ${x.diasFaltam} dia${x.diasFaltam === 1 ? "" : "s"}`, tom: "urgente" }, { txt: "preparo" }]} titulo={x.aud.title} meta={x.aud.proc ? `Processo ${x.aud.proc}` : undefined} acao={abrir} />,
      });
    }
  }
  agora.sort((a, b) => a.k.localeCompare(b.k));

  let confChefia: React.ReactNode = null;
  let emConfN = 0, urgConf = 0;
  if (eu.chefia) {
    const confs = await seguro(listarConferencia());
    const emConf = aguardando(confs || null).map((p) => ({ id: p.id, recebido: p.recebido, urgencia: rotuloUrgencia(p.urgencia), urgente: /^🔴/.test(p.urgencia) || /preso|alvar|liminar|tutela|cgj|cnj/i.test(p.urgencia), ato: rotuloAto(p), sistema: rotuloSistema(p), processo: p.processo, nome: p.nome, obs: p.obs }));
    emConfN = emConf.length;
    urgConf = emConf.filter((c) => c.urgente).length;
    confChefia = emConf.length > 0 && (
      <section aria-labelledby="ms-conf">
        <h2 id="ms-conf" className="sec">Conferir antes da assinatura</h2>
        <ListaConferencia itens={emConf} />
      </section>
    );
  }

  return (
    <main className="pagina">
      <AtualizarSozinha />
      <div className="mesa-topo">
        {cab(eu.chefia ? "As suas tarefas e a carga da Secretaria, numa página." : chefeContadoria ? "As suas tarefas e a carga da Contadoria, numa página." : assessor ? "O que está com você, na ordem, e as providências de toda a unidade." : "Tudo o que está com você, na ordem do que vence primeiro.")}
        <ul className="mesa-chips">
          {eu.chefia && <li className={urgConf ? "terra" : ""}><b>{emConfN}</b>para conferir{urgConf ? ` (${urgConf} urgente${urgConf === 1 ? "" : "s"})` : ""}</li>}
          <li className={paraHoje ? "terra" : ""}><b>{paraHoje}</b>para hoje</li>
          {!eu.chefia && <li><b>{minhas.length}</b>comigo</li>}
          {emApoio.length > 0 && <li className="azul"><b>{emApoio.length}</b>em apoio</li>}
          {nSubst > 0 && <li className="azul"><b>{nSubst}</b>como substituto</li>}
          <li><b>{filaSetor}</b>na fila do setor</li>
          {assessor && <li className="azul"><a href="#ms-canal"><b>{provs.filter(aberta).length}</b>em aberto na unidade</a></li>}
          <li className="verde"><b>{pedidasPorMim}</b>pedida{pedidasPorMim === 1 ? "" : "s"} por mim</li>
        </ul>
      </div>
      {erro}
      <FaixaEventos eventos={eventos} provs={provs} euNome={eu.nome} veTudo={false} chefia={eu.chefia || chefeContadoria || assessor} hoje={hoje} evAtivo={evSel?.id || ""} />
      <div className="mesa-grid">
        <div className="mesa-main">
          {confChefia}
          {evSel && (participaDoEvento(evSel, eu.nome) || eu.chefia || chefeContadoria || assessor) && (
            <CaixaEvento e={evSel} provs={provs} hoje={hoje} euNome={eu.nome} magistrado={false} podeMover meusSetores={meusSetores} />
          )}
          <section aria-labelledby="ms-agora">
            <h2 id="ms-agora" className="sec">Agora — na ordem</h2>
            {agora.length === 0 && <Vazio tom="ok">Nada pendente com você. Bom sinal.</Vazio>}
            {agora.map((i) => i.el)}
          </section>
          {minutas.length > 0 && (
            <section aria-labelledby="ms-assin">
              <h2 id="ms-assin" className="sec">Documentos prontos — {nFalta ? `${nFalta} por encaminhar para assinatura` : "encaminhados hoje"}</h2>
              <div className="pv-caixa">
                {minutas.map((p) => <LinhaProv key={p.id} p={p} hoje={hoje} euNome={eu.nome} podeMover magistrado={false} abrir={nFalta === 1 && !jaEncaminhada(p)} />)}
              </div>
            </section>
          )}
          {emApoio.length > 0 && (
            <section aria-labelledby="ms-apoio">
              <h2 id="ms-apoio" className="sec">Em apoio — a conclusão é do colega</h2>
              <div className="pv-caixa">
                {emApoio.map((p) => <LinhaProv key={p.id} p={p} hoje={hoje} euNome={eu.nome} podeMover={false} magistrado={false} />)}
              </div>
            </section>
          )}
          <section aria-labelledby="ms-subst" className="ms-subst">
            <h2 id="ms-subst" className="sec">Como substituto — providências de quem você substitui</h2>
            {!substAtivo ? (
              <Vazio>Funcionalidade disponível em breve: quando a lista de substitutos estiver no portal, aparecem aqui as providências dos colegas que você substitui, e você poderá concluí-las.</Vazio>
            ) : !substituo.length ? (
              <Vazio>Você não está como substituto de ninguém.</Vazio>
            ) : (
              substituo.map((x) => (
                <div key={x.titular.nome} className="pv-caixa">
                  <div className="ms-subst-tit">
                    <b>{x.titular.nome}</b>
                    <span>você é o {x.ordem}º substituto · {x.provs.length ? `${x.provs.length} em aberto` : "nada em aberto"}</span>
                  </div>
                  {x.provs.map((p) => <LinhaProv key={p.id} p={p} hoje={hoje} euNome={eu.nome} podeMover magistrado={false} />)}
                </div>
              ))
            )}
          </section>
          <FilaDoSetor eu={eu} lista={provs} hoje={hoje} setores={meusSetores} />
          {assessor && <CanalConsolidado magistrado={false} provs={provs} demais={daUnidade} eventos={eventos} hoje={hoje} euNome={eu.nome} meusSetores={meusSetores} ag={ag} />}
          {eu.chefia && <QuadroCarga titulo="Secretaria" prefixo="Secretaria" provs={provs} fichas={fichas} hoje={hoje} />}
          {chefeContadoria && <QuadroCarga titulo="Contadoria" prefixo="Contadoria" provs={provs} fichas={fichas} hoje={hoje} />}
        </div>
        <aside className="mesa-lado">
          <MinhaSemana provs={minhas} preparo={meuPreparo} hoje={hoje} />
          <PedidasPorMim provs={provs} eu={eu} />
          <NotasPessoais notas={notas} hoje={hoje} />
          <DeOndeVem texto="A mesa reúne as providências, a fila do setor, o preparo das audiências e os seus pedidos — que já existem no portal — e ordena por urgência e prazo. As anotações pessoais só você vê. Para pedir uma providência, use a página Providências." />
        </aside>
      </div>
    </main>
  );
}
