import Link from "next/link";
import { redirect } from "next/navigation";
import "./mesa.css";
import { apresentarProcesso, separarProcessos } from "@/lib/texto";
import { requireUser } from "@/lib/user";
import { auxiliaOJuiz, ehAssessorDoJuiz, ehMeuNome, juizTitular, perfil } from "@/lib/papel";
import { ymd } from "@/lib/datas";
import { getUnidade } from "@/lib/unidade";
import { seguro } from "@/lib/seguro";
import { demoMode } from "@/lib/config";
import { aberta, comOJuiz, comServidor, getProvidencias, ordenarProv, SITUACOES_PROV, type Providencia } from "@/lib/providencias";
import { getFichas, setoresDe, setoresProvidencia, type Ficha, substitutosAtivos, titularesDe } from "@/lib/pessoas";
import { getAudienciasPreparo, type AudienciaPreparo } from "@/lib/preparo";
import { getFila, getPauta, type Pedido } from "@/lib/dados";
import { getAvisos } from "@/lib/avisos";
import { getNotas } from "@/lib/notas";
import { AvisoItem } from "@/components/Avisos";
import { NotasPessoais, type NotaView } from "@/components/NotasPessoais";
import { listarDespachos, type DespachoMarcado } from "@/lib/despachos";
import { aguardando, listarConferencia, rotuloAto, rotuloSistema, rotuloUrgencia } from "@/lib/conferencia";
import { nomesEquipe, nomesJuizes } from "@/lib/tarefas";
import { Vazio } from "@/components/Vazio";
import { FormProvidencia } from "@/components/Providencias";
import { LinhaProv } from "@/components/LinhaProv";
import { FaixaEventos } from "@/components/FaixaEventos";
import { eventoAtivo, getComandos, getEventos, type Evento } from "@/lib/eventos";
import { jaEncaminhada, vaiParaAssinatura } from "@/lib/assinatura-prov";
import { agruparProv, CRITERIOS, type Criterio } from "@/lib/agruparProv";
import { ListaConferencia } from "@/components/Conferencia";
import type { AbaPaisagem } from "@/components/AbasPaisagem";
import { AbasColunas, type ResumoMesa } from "@/components/AbasColunas";
import { LinhaAba, PeAba } from "@/components/Paisagem";
import { distribuicao, faltou, prazos, primeira } from "@/lib/resumoAbas";
import { itensAtalhos } from "@/components/mesa/AtalhosMesa";
import { AtualizarSozinha } from "@/components/mesa/AtualizarSozinha";
import { DeslizarAssinado } from "@/components/mesa/DeslizarAssinado";
import { GraficoMesa } from "@/components/mesa/GraficoMesa";
import { getNumeros, rotuloMes } from "@/lib/numeros";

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

/** Prazos e anotações pessoais: a última aba de toda mesa. */
function abaNotas(notas: NotaView[], hoje: string, quem: "" | "juiz" | "auxiliar" = ""): AbaPaisagem {
  const l = notas.filter((n) => !n.feita).sort((a, b) => (a.prazo || "9999").localeCompare(b.prazo || "9999"));
  const venc = l.filter((n) => n.prazo && n.prazo <= hoje).length;
  // As do juiz são vistas também por quem trabalha na mesa dele (16/12/2026).
  const veem = quem === "juiz" ? "Você e a assessoria veem" : quem === "auxiliar" ? "O juiz e você veem" : "Só você vê";
  return { id: "notas", titulo: quem === "auxiliar" ? "Anotações do juiz" : "Suas anotações", n: l.length, sempre: true, resumo: l[0] ? `${veem}: ${l[0].texto.slice(0, 50)}` : `${veem}. Toque para anotar.`, alerta: venc ? `${venc} para hoje` : undefined, conteudo: <NotasPessoais notas={notas} hoje={hoje} de={quem === "auxiliar" ? "juiz" : ""} /> };
}

const addDiasYmd = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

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
      <h2 id="ms-carga" className="sec">{titulo} — quem está com o quê <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>· só a chefia e o juiz veem</span></h2>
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
          <span className="sub-azul">· {abertas.length} em aberto</span>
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
                  <div className="pessoa" style={{ background: fila.some((p) => p.urgente) ? "#E4EAF0" : "#EEF1F3" }}>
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

/** Canal — painel consolidado (10/12; linhas fechadinhas e agrupamentos desde 11/12):
    cada pedido numa linha que abre com a conversa, agrupado pelo critério dos chips. */
function CanalConsolidado({ provs, demais, eventos, hoje, euNome, meusSetores = [], leitor = false, ag, equipe = [], magistrado = true, de = "" }: { de?: string; magistrado?: boolean; provs: Providencia[]; demais: Providencia[]; eventos: Evento[]; hoje: string; euNome: string; meusSetores?: string[]; leitor?: boolean; ag: Criterio; equipe?: string[] }) {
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
          <Link key={c} className={`pv-chip ${ag === c ? "ativa" : ""}`} href={`/?${de ? `de=${de}&` : ""}ag=${c}#unidade`} scroll={false}>{CRITERIOS[c]}</Link>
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
                  {ev ? <><Link href={`/eventos/${ev.id}`}>{ev.nome}</Link>{ev.data ? <span className="tn"> · {ev.data.split("-").reverse().join("/")}</span> : null}</> : g.rotulo}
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

/** A Minha mesa inteira, mostrada dentro do Início (24/12/2026: a página /mesa deixou de existir e redireciona para cá). */
export async function MesaConteudo({ searchParams }: { searchParams: Promise<{ ag?: string; ev?: string; de?: string }> }) {
  const u = await requireUser();
  const eu = await perfil(u);
  /** As outras páginas do portal viram blocos-resumo na mesa ("Acompanhar"); absorvem as abas de mesmo assunto. */
  const resumosMesa = async (abas: AbaPaisagem[], papel: { magistrado: boolean; chefia: boolean; mesaDoJuiz: boolean }, unidade: Providencia[] | null, hojeYmd: string): Promise<ResumoMesa[]> => {
    const de = (id: string) => abas.find((a) => a.id === id);
    const pauta = de("pauta"), risco = de("risco"), desp = de("despachos");
    const at = await itensAtalhos(u, papel).catch(() => []);
    const ab = (unidade || []).filter(comServidor);
    const vencidas = ab.filter((x) => x.prazo && x.prazo < hojeYmd).length;
    return [
      { id: "r-pauta", titulo: "Pauta", href: "/pauta", abrir: "Abrir a Pauta", abas: ["pauta", "risco"], alerta: risco?.n ? `${risco.n} em risco` : undefined,
        linhas: [pauta ? `Hoje: ${pauta.n || 0} · ${pauta.resumo}` : "Audiências das próximas quatro semanas", ...(risco?.n ? [`Em risco: ${risco.resumo.replace(/^Primeira: /, "primeira em ")}`] : [])] },
      { id: "r-prov", titulo: "Providências", href: "/providencias", abrir: "Abrir Providências", alerta: unidade && vencidas ? `${vencidas} com prazo vencido` : undefined,
        linhas: unidade ? [`${ab.length} em aberto na unidade`, `${ab.filter((x) => x.urgente).length} urgentes · ${ab.filter((x) => !x.para).length} sem responsável`] : ["Tudo o que foi pedido na unidade, com busca e filtros"] },
      ...(desp ? [{ id: "r-adv", titulo: "Advocacia", href: papel.magistrado ? "/magistrado#desp" : "/pauta", abrir: papel.magistrado ? "Abrir a Área do magistrado" : "Abrir a Pauta", abas: ["despachos"], alerta: desp.alerta,
        linhas: [`${desp.n || 0} ${desp.n === 1 ? "despacho marcado" : "despachos marcados"}`, desp.resumo] }] : []),
      ...at.map((i) => ({ id: `r-${i.href.slice(1)}`, titulo: i.nome, href: i.href, abrir: "Abrir", alerta: i.alerta || undefined, linhas: [i.txt] })),
    ];
  };
  const hoje = ymd();
  const [provsT, setoresMeus, preparoT, fichasT, notasT, eventosT, sp, equipeT] = await Promise.all([
    seguro(getProvidencias()),
    setoresDe(u.email),
    seguro(getAudienciasPreparo()),
    seguro(getFichas()),
    seguro(getNotas(u.email)),
    seguro(getEventos()),
    searchParams,
    seguro(nomesEquipe()), // o servidor também precisa: edita os próprios pedidos antes de alguém assumir
  ]);
  const equipe = equipeT || [];
  // O juiz sempre recebe o que é pedido ao setor "Juiz", mesmo que a ficha dele esteja com outro e-mail.
  const meusSetores = eu.magistrado ? [...new Set([...setoresMeus, "Juiz"])] : setoresMeus;
  const eventos = eventosT || [];
  const ag: Criterio = sp.ag && sp.ag in CRITERIOS ? (sp.ag as Criterio) : "evento";
  if (sp.ev) redirect(`/eventos/${encodeURIComponent(sp.ev)}`);
  // Quem trabalha na mesa do juiz alterna entre a própria mesa e a dele (16/12/2026).
  const auxilia = !eu.magistrado && !eu.visitante && (await auxiliaOJuiz(u));
  const naMesaDoJuiz = auxilia && sp.de === "juiz";
  const titular = naMesaDoJuiz ? await juizTitular() : null;
  const notasDele = titular ? await seguro(Promise.all(titular.emails.map((e) => getNotas(e))).then((l) => l.flat())) : null;
  const notas = (naMesaDoJuiz ? notasDele : notasT) || [];
  const provs = provsT || [];
  const preparo = preparoT?.lista || [];
  const fichas = fichasT || [];
  const fichaMinha = fichas.find((f) => f.email.trim().toLowerCase() === u.email.toLowerCase());
  const chefeContadoria = !eu.magistrado && !eu.chefia && /chefe de contadoria/i.test(`${fichaMinha?.cargo || ""} ${fichaMinha?.perfil || ""}`);
  const cab = (sub: string) => (
    <div className="nv-mesa-cab">
      <h2 className="nv-sec">{naMesaDoJuiz ? "Mesa do juiz" : "Minha mesa"}{sub && <small style={{ letterSpacing: 0, textTransform: "none", fontWeight: 400, fontSize: 15 }}>{sub}</small>}</h2>
      {auxilia && (
        <nav className="mesa-troca" aria-label="De quem é a mesa">
          <Link href="/#mesa" aria-current={naMesaDoJuiz ? undefined : "page"}>Minha mesa</Link>
          <Link href="/?de=juiz#mesa" aria-current={naMesaDoJuiz ? "page" : undefined}>Mesa do juiz</Link>
        </nav>
      )}
    </div>
  );
  const erro = !provsT && <Vazio tom="erro">Não foi possível ler as providências agora. Tente de novo em alguns minutos.</Vazio>;

  /* ---------------- Mesa do magistrado (o juiz visitante vê a mesma mesa, em leitura) ---------------- */
  if (eu.magistrado || eu.visitante || naMesaDoJuiz) {
    const leitor = eu.visitante;
    // As anotações do juiz são vistas por mais alguém? (campo "Trabalham na mesa do juiz" da aba Unidade)
    const compartilhada = eu.magistrado && (await getUnidade()).naMesaDoJuiz.length > 0 && Boolean((await juizTitular())?.emails.includes(u.email.toLowerCase()));
    const [filaT, avisosT, pautaT, numerosT, meu, comandosT, setoresT, juizes] = await Promise.all([
      seguro(getFila(0)), seguro(getAvisos()), seguro(getPauta(hoje, 1)), seguro(getNumeros()),
      titular ? titular.eh : ehMeuNome(u, eu.nome), seguro(getComandos()), setoresProvidencia(), nomesJuizes(),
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

    const pedidos = fila.slice(0, 40) as Pedido[];
    const linhas = (l: Providencia[]) => l.map((p) => (
      <LinhaProv key={p.id} p={p} hoje={hoje} eventoNome={nomeEv.get(p.eventoId) || ""} euNome={eu.nome} magistrado={!leitor} equipe={equipe} podeMover={!leitor} podeAssumir={!leitor && !naMesaDoJuiz && comServidor(p) && Boolean(p.setorDestino) && !p.responsavel && meusSetores.includes(p.setorDestino)} />
    ));
    const naUnidade = provs.filter(aberta);
    const meses = numerosT?.meses || [];
    const ultimo = meses[meses.length - 1];
    const proxAud = pautaHoje.find((a) => a.start.getTime() > Date.now());
    const emRisco = preparo.filter((x) => x.alerta);
    const abas: AbaPaisagem[] = [
      {
        id: "assinar", titulo: "Para assinar", n: fila.length, sempre: !filaT,
        resumo: !filaT ? "A fila não pôde ser lida agora." : pedidos[0] ? `Primeiro: ${pedidos[0].ato.toLowerCase()}, pedido por ${pedidos[0].servidor.split(" ")[0]}` : "Tudo assinado.",
        alerta: urgentes.length ? `${urgentes.length} urgente${urgentes.length === 1 ? "" : "s"}` : undefined,
        conteudo: !filaT ? <PeAba>Não foi possível ler a fila agora. Tente de novo em alguns minutos.</PeAba> : (
          <ul className="mesa-fila">
            {pedidos.map((p) => (
              <li key={`${p.recebido}-${p.processo}`}>
                <div className="mesa-fila-info">
                  <div className="comp-topo">
                    <span className={`comp-sit ${p.cor === "urgente" ? "s-atrasado" : p.cor === "hoje" ? "s-pendente" : ""}`}>{p.urgencia || "Normal"}</span>
                    <span className="comp-sit">{p.sistema}</span>
                  </div>
                  {/* O número do processo é o título; depois, quem pediu; por fim, o ato e a hora. */}
                  <div className="prov-desc proc-tit">{p.processo ? separarProcessos(p.processo).map((n, i) => <span key={i}>{i ? " · " : ""}<span className="tn" style={{ whiteSpace: "nowrap" }}>{n}</span></span>) : p.ato}</div>
                  <div className="comp-rodape proc-quem" style={{ margin: 0 }}><b>{p.servidor}</b>{p.processo ? ` | ${p.ato}` : ""} · {p.recebido.replace(/^(\d{2}\/\d{2})\/\d{4} (\d{1,2}:\d{2}).*$/, "$1 às $2")}</div>
                </div>
                {eu.magistrado && <DeslizarAssinado recebido={p.recebido} processo={p.processo} ato={p.ato} />}
              </li>
            ))}
          </ul>
        ),
      },
      ...(leitor ? [] : [{ id: "comigo", tambem: ["providencias"], titulo: naMesaDoJuiz ? "Providências com o juiz" : "Providências com você", n: minhasJuiz.length, resumo: minhasJuiz.length ? primeira(minhasJuiz, eu.nome) : naMesaDoJuiz ? "Ninguém pediu nada a ele." : "Ninguém pediu nada a você.", alerta: prazos(minhasJuiz, hoje), conteudo: linhas(minhasJuiz) }]),
      { id: "conferir", titulo: "Para conferir", n: conferir.length, resumo: conferir.length ? `Cumpridas por ${distribuicao(conferir)}` : "Nada aguardando conferência.", conteudo: linhas(conferir) },
      ...(leitor ? [] : [{ id: "pedidas", titulo: naMesaDoJuiz ? "Pedidas pelo juiz" : "Pedidas por você", n: pedidasJuiz.length, resumo: pedidasJuiz.length ? `Com ${distribuicao(pedidasJuiz)}` : naMesaDoJuiz ? "Nenhum pedido dele em aberto." : "Nenhum pedido seu em aberto.", alerta: prazos(pedidasJuiz, hoje), conteudo: linhas(pedidasJuiz) }]),
      {
        id: "pauta", titulo: "Pauta de hoje", n: pautaHoje.length,
        resumo: proxAud ? `Próxima às ${hora(proxAud.start.toISOString())}: ${proxAud.title}` : pautaHoje.length ? "Todas encerradas." : pautaT ? "Pauta livre hoje." : "A pauta não pôde ser lida agora.",
        conteudo: <>{pautaHoje.map((a) => <LinhaAba key={a.id} t={a.title} d={a.proc || undefined} v={hora(a.start.toISOString())} />)}<PeAba><Link href="/pauta">Abrir a Pauta</Link></PeAba></>,
      },
      ...(emRisco.length ? [{
        id: "risco", titulo: "Audiências em risco", n: emRisco.length,
        resumo: `Primeira: ${br(emRisco[0].dia)}, ${emRisco[0].aud.title}`, alerta: "A 7 dias ou menos sem estar pronta, ou com marco atrasado",
        conteudo: <>{emRisco.slice(0, 15).map((x) => <LinhaAba key={x.aud.id} t={x.aud.title} d={[x.aud.proc, x.prep.responsavel ? `com ${x.prep.responsavel.split(" ")[0]}` : "sem responsável"].filter(Boolean).join(" · ")} v={br(x.dia)} forte />)}<PeAba><Link href="/pauta/preparo?ver=risco">Abrir o Preparo das audiências</Link></PeAba></>,
      }] : []),
      {
        id: "despachos", titulo: "Despachos com advogados", n: despachosProximos.length,
        resumo: despachosProximos[0] ? `Próximo: ${rotuloDesp(despachosProximos[0].inicio)}` : "Nenhum marcado.",
        alerta: despHoje.length ? `${despHoje.length} hoje` : undefined,
        conteudo: <>{despachosProximos.map((d) => <LinhaAba key={d.id} t={d.titulo.replace(/^Despacho\s*[–-]\s*/, "")} d={d.processo || undefined} v={rotuloDesp(d.inicio)} />)}{eu.magistrado && <PeAba><Link href="/magistrado#desp">Ver na Área do magistrado</Link></PeAba>}</>,
      },
      {
        id: "avisos", titulo: "Avisos a validar", n: avisosPend.length,
        resumo: avisosPend[0] ? `${avisosPend[0].titulo}${avisosPend[0].por ? `, enviado por ${avisosPend[0].por.split(" ")[0]}` : ""}` : "Nenhum aviso esperando.",
        conteudo: naMesaDoJuiz ? <div className="ap-c">{avisosPend.map(({ email: _e, ...a }) => <AvisoItem key={a.id} a={a} magistrado podeEditar podeTirar publicaDireto />)}</div> : <>{avisosPend.map((a) => <LinhaAba key={a.id} t={a.titulo} d={a.por ? `Enviado por ${a.por}` : undefined} />)}{!leitor && <PeAba><Link href="/magistrado#valid">Validar na Área do magistrado</Link></PeAba>}</>,
      },
      {
        id: "unidade", tambem: ["ms-canal"], titulo: "Toda a unidade", n: naUnidade.length, sempre: true,
        resumo: naUnidade.length ? `Com ${distribuicao(naUnidade.filter(comServidor)) || "ninguém; tudo cumprido"}` : "Nada em aberto.", alerta: prazos(naUnidade, hoje),
        conteudo: <div className="ap-c"><CargaUnidade provs={provs} fichas={fichas} hoje={hoje} /><CanalConsolidado provs={provs} demais={demais} eventos={eventos} hoje={hoje} euNome={eu.nome} meusSetores={naMesaDoJuiz ? [] : meusSetores} leitor={leitor} ag={ag} equipe={equipe} de={naMesaDoJuiz ? "juiz" : ""} /></div>,
      },
      {
        id: "numeros", titulo: "Números do TJMG", n: ultimo?.pendentes || 0, resumo: ultimo ? `Processos no acervo, em ${rotuloMes(ultimo.mes)}` : "Ainda não carregados.",
        conteudo: <><div className="ap-c"><GraficoMesa meses={meses.map((m) => ({ mes: m.mes, rot: rotuloMes(m.mes), pendentes: m.pendentes, conclusos: m.conclusosDecisao + m.conclusosJulgamento, baixados: m.baixados, casosNovos: m.casosNovos }))} /></div><PeAba><Link href="/numeros">Todos os números</Link></PeAba></>,
      },
      abaNotas(notas, hoje, naMesaDoJuiz ? "auxiliar" : compartilhada ? "juiz" : ""),
    ];

    const resJuiz = await resumosMesa(abas, { magistrado: eu.magistrado, chefia: false, mesaDoJuiz: naMesaDoJuiz }, naUnidade, hoje);
    return (
      <section className="nv-mesa" id="mesa" aria-label="Minha mesa">
        <AtualizarSozinha />
        {cab(leitor ? "Visão de leitura: você acompanha a unidade, sem alterar nada." : naMesaDoJuiz ? "O que você fizer aqui fica registrado com o seu nome; só o juiz marca “Assinado”." : "")}
        {erro}
        <FaixaEventos eventos={eventos} provs={provs} euNome={eu.nome} veTudo gerenciaTudo={!leitor} leitor={leitor} hoje={hoje} />
        <div className="mesa-main pag-abas">
          {eu.magistrado && (
            <details className="comp-novo">
              <summary className="btn btn-principal">Nova providência</summary>
              <FormProvidencia equipe={equipe} setores={setoresT} juizes={juizes} comandos={comandosT || []} eventos={eventos.filter((e) => eventoAtivo(e, hoje)).map((e) => ({ id: e.id, nome: e.nome }))} />
            </details>
          )}
          <AbasColunas abas={faltou(abas, { assinar: !filaT, comigo: !provsT, conferir: !provsT, pedidas: !provsT, unidade: !provsT, pauta: !pautaT, despachos: !despachosT, avisos: !avisosT, numeros: !numerosT, notas: naMesaDoJuiz ? !notasDele : !notasT })} resumos={resJuiz} rotulo={naMesaDoJuiz ? "Partes da mesa do juiz" : "Partes da sua mesa"} inicial={sp.ag ? "unidade" : ""} />
        </div>
      </section>
    );
  }

  /* ---------------- Mesa do servidor (e das chefias) ---------------- */
  const minhas = ordenarProv(provs.filter((p) => (p.para === eu.nome || p.responsavel === eu.nome) && comServidor(p)));
  // O assessor do juiz acompanha as providências da unidade inteira (15/12/2026); age só nas dele e nas que pediu.
  const assessor = await ehAssessorDoJuiz(u);
  const meuPreparo = preparo.filter((x) => x.prep.responsavel === eu.nome && x.prep.situacao !== "pronta");
  const filaSetor = ordenarProv(provs.filter((p) => p.setorDestino && meusSetores.includes(p.setorDestino) && !p.responsavel && comServidor(p)));
  const comColegas = ordenarProv(provs.filter((p) => p.setorDestino && meusSetores.includes(p.setorDestino) && p.responsavel && p.responsavel !== eu.nome && comServidor(p)));
  const pedidas = ordenarProv(provs.filter((p) => p.por === eu.nome && aberta(p) && p.para !== eu.nome && p.responsavel !== eu.nome));
  const emApoio = ordenarProv(provs.filter((p) => p.apoios.includes(eu.nome) && p.para !== eu.nome && p.responsavel !== eu.nome && comServidor(p)));
  // Minutas cumpridas cujo pedido de assinatura ainda não saiu (15/12/2026).
  const prontas = ordenarProv(provs.filter((p) => p.situacao === "cumprida" && (p.para === eu.nome || p.responsavel === eu.nome) && vaiParaAssinatura(p)));
  // As encaminhadas hoje ficam à vista, como confirmação.
  const minutas = prontas.filter((p) => !jaEncaminhada(p) || dataIso(p.alteradoEm).slice(0, 10) === hoje);
  const nFalta = minutas.filter((p) => !jaEncaminhada(p)).length;
  // Cumpridas por mim, à espera de quem pediu finalizar (16/12/2026): caixa própria, fechada; finalizada some, reaberta volta ao "Agora".
  const cumpridas = provs
    .filter((p) => p.situacao === "cumprida" && (p.para === eu.nome || p.responsavel === eu.nome) && !minutas.includes(p))
    .sort((a, b) => dataIso(b.alteradoEm || b.em).localeCompare(dataIso(a.alteradoEm || a.em)));
  const jaNaMesa = new Set([...minhas, ...emApoio, ...minutas, ...cumpridas, ...provs.filter((p) => p.setorDestino && meusSetores.includes(p.setorDestino) && !p.responsavel)]);
  const daUnidade = assessor ? ordenarProv(provs.filter((p) => aberta(p) && !jaNaMesa.has(p))) : [];
  // Substitutos (14/12/2026): as providências dos colegas que a pessoa substitui aparecem sempre, e ela pode concluí-las.
  const substAtivo = substitutosAtivos(fichas);
  const substituo = titularesDe(eu.nome, fichas).map((x) => ({
    ...x,
    provs: ordenarProv(provs.filter((p) => aberta(p) && comServidor(p) && (p.responsavel || p.para) === x.titular.nome)),
  }));
  const nSubst = substituo.reduce((a, x) => a + x.provs.length, 0);

  const agora: ItemAgora[] = [];
  const em7 = addDiasYmd(hoje, 7);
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
    if (!x.marcosAgora.length && (x.alerta || x.dia <= em7)) {
      agora.push({
        k: `0|${x.dia}|p`,
        el: <Tarefa key={x.prep.id} tom="azul" badges={[{ txt: `audiência em ${x.diasFaltam} dia${x.diasFaltam === 1 ? "" : "s"}`, tom: x.alerta ? "urgente" : "info" }, { txt: "preparo" }]} titulo={x.aud.title} meta={x.aud.proc ? `Processo ${x.aud.proc}` : undefined} acao={abrir} />,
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
    confChefia = <div className="ap-c"><ListaConferencia itens={emConf} /></div>;
  }

  const linhas = (l: Providencia[], o: { mover?: boolean; assumir?: boolean; abrir?: boolean } = {}) => l.map((p) => (
    <LinhaProv key={p.id} p={p} hoje={hoje} euNome={eu.nome} magistrado={false} equipe={equipe} podeMover={o.mover} podeAssumir={o.assumir} abrir={o.abrir && !jaEncaminhada(p)} />
  ));
  const urgPrep = agora.filter((i) => i.k.startsWith("0")).length;
  const carga = eu.chefia ? { titulo: "Secretaria", prefixo: "Secretaria" } : chefeContadoria ? { titulo: "Contadoria", prefixo: "Contadoria" } : null;
  const naUnidade = provs.filter(aberta);
  const nCarga = carga ? provs.filter((p) => comServidor(p) && (p.setorDestino.startsWith(carga.prefixo) || fichas.some((f) => f.setor.startsWith(carga.prefixo) && (f.nome === p.para || f.nome === p.responsavel)))) : [];
  // Só aparecem as abas que têm algo; ficam sempre as de base (com você, fila, pedidas, anotações).
  const abas: AbaPaisagem[] = [
    ...(emConfN ? [{ id: "conferencia", titulo: "Conferir antes da assinatura", n: emConfN, resumo: "Documentos que dependem da sua conferência", alerta: urgConf ? `${urgConf} urgente${urgConf === 1 ? "" : "s"}` : undefined, conteudo: confChefia }] : []),
    { id: "comigo", tambem: ["providencias"], titulo: "Com você", n: minhas.length, resumo: minhas.length ? primeira(minhas, eu.nome) : "Nada pendente com você.", alerta: prazos(minhas, hoje), conteudo: linhas(minhas, { mover: true }) },
    ...(minutas.length ? [{ id: "prontas", titulo: assessor ? "Minutas por encaminhar" : "Documentos prontos", n: nFalta, sempre: true, resumo: nFalta ? "Prontos; falta mandar para a assinatura" : "Encaminhados hoje para a assinatura", conteudo: linhas(minutas, { mover: true, abrir: nFalta === 1 }) }] : []),
    ...(meusSetores.length ? [{
      id: "fila", titulo: meusSetores.length === 1 ? `Fila: ${meusSetores[0]}` : "Fila dos seus setores", n: filaSetor.length, sempre: comColegas.length > 0,
      resumo: filaSetor.length ? "Sem responsável; quem puder, assume" : "Nenhum pedido aguardando no seu setor.", alerta: prazos(filaSetor, hoje),
      conteudo: <>{filaSetor.length ? linhas(filaSetor, { assumir: true }) : <PeAba>Nenhum pedido aguardando no seu setor.</PeAba>}{comColegas.length > 0 && <><h3 className="ap-sub">Assumidas por colegas do setor ({comColegas.length})</h3>{linhas(comColegas)}</>}</>,
    }] : []),
    ...(agora.length ? [{ id: "preparo", titulo: "Preparo das audiências", n: agora.length, resumo: "O que falta conferir nas audiências que estão com você", alerta: urgPrep ? `${urgPrep} exige${urgPrep === 1 ? "" : "m"} atenção` : undefined, conteudo: <div className="ap-c">{agora.map((i) => i.el)}</div> }] : []),
    ...(emApoio.length ? [{ id: "apoio", titulo: "Em apoio", n: emApoio.length, resumo: `A conclusão é do colega: ${distribuicao(emApoio)}`, alerta: prazos(emApoio, hoje), conteudo: linhas(emApoio) }] : []),
    ...(substAtivo && substituo.length ? [{
      id: "substituto", tambem: ["ms-subst"], titulo: "Como substituto", n: nSubst, sempre: true, resumo: `Você substitui ${substituo.map((x) => x.titular.nome.split(" ")[0]).join(", ")}`,
      alerta: prazos(substituo.flatMap((x) => x.provs), hoje),
      conteudo: <>{substituo.map((x) => <div key={x.titular.nome}><h3 className="ap-sub">{x.titular.nome} <small className="muted">· você é o {x.ordem}º substituto{x.provs.length ? "" : " · nada em aberto"}</small></h3>{linhas(x.provs, { mover: true })}</div>)}</>,
    }] : []),
    { id: "pedidas", titulo: "Pedidas por você", n: pedidas.length, resumo: pedidas.length ? `Com ${distribuicao(pedidas)}` : "Nenhum pedido seu em aberto.", alerta: prazos(pedidas, hoje), conteudo: linhas(pedidas, { mover: true }) },
    ...(carga ? [{ id: "carga", titulo: `${carga.titulo}: quem está com o quê`, n: nCarga.length, resumo: nCarga.length ? distribuicao(nCarga) : "Nada em aberto.", alerta: prazos(nCarga, hoje), conteudo: <div className="ap-c"><QuadroCarga titulo={carga.titulo} prefixo={carga.prefixo} provs={provs} fichas={fichas} hoje={hoje} /></div> }] : []),
    ...(assessor ? [{ id: "unidade", tambem: ["ms-canal"], titulo: "Toda a unidade", n: naUnidade.length, resumo: "Você acompanha e responde", alerta: prazos(naUnidade, hoje), conteudo: <div className="ap-c"><CanalConsolidado magistrado={false} provs={provs} demais={daUnidade} eventos={eventos} hoje={hoje} euNome={eu.nome} meusSetores={meusSetores} ag={ag} /></div> }] : []),
    ...(cumpridas.length ? [{ id: "cumpridas", titulo: "Tarefas cumpridas", n: cumpridas.length, resumo: "Aguardando quem pediu conferir", conteudo: linhas(cumpridas) }] : []),
    abaNotas(notas, hoje),
  ];

  const resServ = await resumosMesa(abas, { magistrado: false, chefia: eu.chefia, mesaDoJuiz: false }, eu.chefia || assessor ? naUnidade : null, hoje);
  return (
    <section className="nv-mesa" id="mesa" aria-label="Minha mesa">
      <AtualizarSozinha />
      {cab("")}
      {erro}
      <FaixaEventos eventos={eventos} provs={provs} euNome={eu.nome} veTudo={eu.chefia || chefeContadoria || assessor} gerenciaTudo={eu.chefia} hoje={hoje} />
      <div className="mesa-main pag-abas">
        <AbasColunas abas={faltou(abas, { comigo: !provsT, fila: !provsT, pedidas: !provsT, carga: !provsT, unidade: !provsT, substituto: !provsT, notas: !notasT })} resumos={resServ} rotulo="Partes da sua mesa" inicial={sp.ag && assessor ? "unidade" : ""} />
      </div>
    </section>
  );
}
