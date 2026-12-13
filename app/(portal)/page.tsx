import Link from "next/link";
import { Suspense } from "react";
import { getFila, getMural, getPauta, quemEstaFora } from "@/lib/dados";
import { ddmm, hm, longDate, monthName, saudacao, ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { getCompromissos, proximos, TIPOS_COMP } from "@/lib/compromissos";
import { aberta, comServidor, getProvidencias, ordenarProv } from "@/lib/providencias";
import { perfil } from "@/lib/papel";
import { getReacoes, resumir } from "@/lib/reacoes";
import { Reacoes } from "@/components/Reacoes";
import { AvisoHome } from "@/components/AvisoHome";
import { SISTEMAS } from "@/lib/conteudo";
import { getAudienciasPreparo, resumoPreparo } from "@/lib/preparo";
import { SITUACOES as SIT_PREP } from "@/lib/preparo-tipos";
import { TIPOS } from "@/lib/dados";
import { estadoDe } from "@/components/LinhaDoTempo";
import { getFotos } from "@/lib/fotos";
import { Carrossel } from "@/components/Fotos";
import { Calendario } from "@/components/Calendario";
import { addDays } from "@/lib/datas";
import { requireUser } from "@/lib/user";
import { ItemPedido } from "@/components/ItemPedido";
import { Noticias, NoticiasCarregando } from "@/components/Noticias";
import { Vazio } from "@/components/Vazio";
import { deHoje, getAniversariantes, getModo, getParabens, msgPadrao, recebeFaixa, textoDe } from "@/lib/aniversarios";
import { getUnidade } from "@/lib/unidade";
import { CartaoAniversario, FaixaParabens } from "@/components/Parabens";
import { IconeExterno, IconeSeta, IconeEscudo, IconeMonitor, IconeDocumento, IconePessoa, IconePredio } from "@/components/icones";
import { HeroInicio, type Parte } from "@/components/inicio/HeroInicio";
import { Camadas } from "@/components/inicio/Camadas";

/** Terceira linha do topo (apagada): quantos compromissos hoje e o próximo. */
function linhaHoje(n: number | undefined, proxima?: Date) {
  if (n === undefined) return "A pauta não pôde ser carregada agora.";
  if (n === 0) return "Nenhuma audiência hoje.";
  const qtd = n === 1 ? "1 compromisso hoje" : `${n} compromissos hoje`;
  return proxima ? `${qtd}, o próximo às ${hm(proxima)}.` : `${qtd}, ${n === 1 ? "já encerrado" : "todos encerrados"}.`;
}

/** Cabeçalho de cada seção do Início: etiqueta, título em duas linhas e o número em contorno atrás. */
function CabSecao({ n, etq, a, b, id }: { n: string; etq: string; a: string; b: string; id: string }) {
  return (
    <div className="rh-bl-h">
      <svg className="rh-md" viewBox="0 0 400 260" aria-hidden="true"><text x="200" y="215" textAnchor="middle">{n}</text></svg>
      <span className="etq-pg">{etq}</span>
      <h2 className="rh-tt" id={id}><span><span>{a}</span></span> <span><span>{b}</span></span></h2>
    </div>
  );
}

export default async function Inicio() {
  const hoje = ymd();
  const unidade = await getUnidade();
  const [user, pauta, fila, mural, comps] = await Promise.all([
    requireUser(),
    seguro(getPauta(hoje, 1)),
    seguro(getFila()),
    seguro(getMural()),
    seguro(getCompromissos()),
  ]);
  const [eu, provs, reacoes, preparo, fotos] = await Promise.all([perfil(user), seguro(getProvidencias()), getReacoes().catch(() => []), seguro(getAudienciasPreparo()), seguro(getFotos())]);
  const fotosQuadro = (fotos || []).filter((f) => f.situacao === "publicada").map((f) => ({ id: f.id, url: f.url, legenda: f.legenda, por: f.por, em: f.em }));
  const rp = preparo ? resumoPreparo(preparo.lista) : null;
  const meuEmail = user.email.toLowerCase();
  const minhasProv = ordenarProv((provs || []).filter((p) => comServidor(p) && p.para === eu.nome));
  // Juiz vê todas; chefia vê as que pediu. Cumpridas (para conferir) primeiro.
  const pedidasProv = eu.magistrado || eu.chefia
    ? (provs || []).filter((p) => aberta(p) && (eu.magistrado || p.por === eu.nome))
    : [];
  const pedidasOrd = [
    ...pedidasProv.filter((p) => p.situacao === "cumprida"),
    ...ordenarProv(pedidasProv.filter(comServidor)),
  ];
  const nConferir = pedidasProv.filter((p) => p.situacao === "cumprida").length;
  const SIT_CURTA: Record<string, string> = { pendente: "Pendente", andamento: "Em andamento", ajuste: "Em ajuste", cumprida: "Conferir" };
  const semana = comps ? proximos(comps).filter((c) => c.data <= addDays(hoje, 7)) : [];
  const dia = pauta?.dias[0];
  const [, mesAtual, diaAtual] = hoje.split("-").map(Number);
  const fora = mural ? quemEstaFora(mural.ferias, hoje) : null;
  const aniversarios = (mural?.aniversarios || []).filter((a) => a.mes === mesAtual).sort((a, b) => a.dia - b.dia);
  // Parabéns: só para quem tem e-mail na aba Aniversariantes e foi confirmado pelo administrador.
  const anivHoje = deHoje((await seguro(getAniversariantes())) || [], hoje).filter(recebeFaixa);
  const [parabens, modoParab] = anivHoje.length ? await Promise.all([getParabens().catch(() => []), getModo().catch(() => "na hora" as const)]) : [[], "na hora" as const];
  const souAniv = anivHoje.find((a) => a.email === meuEmail);
  const padraoParab = souAniv ? await msgPadrao() : "";
  const paraMim = souAniv ? parabens.filter((p) => p.data === hoje && p.para === meuEmail && p.situacao === "visivel") : [];
  const colegasAniv = anivHoje.filter((a) => a.email !== meuEmail);
  const iniciais = (n: string) => { const w = n.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter(Boolean); return ((w[0]?.[0] || "") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase(); };
  const urgentes = fila?.pedidos.filter((p) => p.cor === "urgente").length || 0;
  const agoraMs = Date.now();
  const proxima = dia?.audiencias.find((a) => a.start.getTime() > agoraMs);

  const nPauta = dia?.audiencias.length;
  const nFila = fila?.pedidos.length;
  const nFora = fora?.agora.length;
  const atalhos = [
    ...SISTEMAS[0].links.map((l) => ({ ...l, icone: l.sigla === "SEEU" ? <IconeEscudo size={21} /> : l.sigla === "PJe" ? <IconeMonitor size={21} /> : <IconeDocumento size={21} /> })),
    ...SISTEMAS[1].links.map((l) => ({ ...l, icone: l.sigla === "BNMP" ? <IconePessoa size={21} /> : <IconePredio size={21} /> })),
  ];
  const provsVer = minhasProv.length ? minhasProv : pedidasOrd;

  const prepPorId = new Map((preparo?.lista || []).map((x) => [x.aud.id, x]));
  const nConferirPrep = rp ? rp.total - rp.prontas : 0;
  const SELOS: Record<string, [string, string, string]> = {
    eproc: ["ep", "#2F5D4C", "#E7EFEA"],
    PJe: ["PJ", "#2E4F7A", "#E6ECF4"],
    SEEU: ["SE", "#8E2F24", "#F5E6E3"],
    "2º grau": ["2º", "#5B4A7A", "#ECE8F3"],
    PDPJ: ["PD", "#8A5A12", "#F6EEDD"],
    BNMP: ["BN", "#3B3934", "#ECE9E2"],
  };
  const descSis = (l: { sigla?: string; desc: string }) =>
    l.sigla === "PDPJ" ? "SISBAJUD, RENAJUD e outros" : l.sigla === "2º grau" ? "Recursos no TJMG" : l.sigla === "eproc" ? "Processos eletrônicos" : l.sigla === "PJe" ? "Processos antigos" : l.sigla === "BNMP" ? "Mandados de prisão" : l.desc;

  const nomeCurto = eu.nome ? eu.nome.split(" ")[0] : user.firstName || "";
  const partes: Parte[] = [
    { id: "hoje", nome: "Hoje", frase: "Pauta de hoje, assinaturas e providências: o que pede você hoje.", num: nFila === undefined ? "–" : String(nFila), texto: urgentes ? `pedidos de assinatura · ${urgentes} urgente${urgentes === 1 ? "" : "s"}` : "pedidos de assinatura" },
    { id: "agenda", nome: "Agenda", frase: "Compromissos do juiz em sete dias e o calendário de feriados, plantões e férias.", num: proxima ? hm(proxima.start) : String(semana.length), texto: proxima ? "próximo compromisso de hoje" : "compromissos do juiz em 7 dias" },
    { id: "gabinete", nome: "Gabinete", frase: "Avisos do gabinete, fotos da comarca e quem está na unidade.", num: mural ? String(mural.avisos.length) : "–", texto: `avisos do gabinete${nFora ? ` · ${nFora} de férias` : ""}` },
    { id: "noticias", nome: "Notícias", frase: "O que saiu no TJMG, no STJ e no STF.", num: "3", texto: "tribunais acompanhados" },
  ];

  return (
    <main className="pagina inicio c-inicio rh-inicio">
      <Camadas>
        <HeroInicio saudacao={saudacao()} nome={nomeCurto || "bem-vindo"} linha3={linhaHoje(nPauta, proxima?.start)} data={longDate(hoje)} partes={partes} />
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl" id="hoje" aria-labelledby="t-hoje">
          <div className="rh-wrap">
            <CabSecao n="01" etq="Hoje" a="O que pede você" b="hoje." id="t-hoje" />
      {souAniv && (
              <FaixaParabens
                nome={(eu.nome || souAniv.nome).split(" ")[0]}
                dia={String(diaAtual).padStart(2, "0")}
                mes={monthName(mesAtual).toUpperCase()}
                texto={textoDe(souAniv, padraoParab)}
                mensagens={paraMim.filter((p) => p.texto).map((p) => ({ id: p.id, de: p.de, texto: p.texto, quando: p.quando.slice(-5) }))}
                semTexto={paraMim.filter((p) => !p.texto).map((p) => p.de.split(" ")[0])}
                chave={`parabens-${hoje}`}
              />
            )}
            {colegasAniv.map((a) => {
              const meu = parabens.find((p) => p.data === hoje && p.para === a.email && p.deEmail === meuEmail);
              return (
                <CartaoAniversario
                  key={a.linha}
                  linha={a.linha}
                  nome={a.nome}
                  setor={a.setor}
                  iniciais={iniciais(a.nome)}
                  enviado={Boolean(meu)}
                  pendente={meu?.situacao === "pendente"}
                  modoAprovar={modoParab === "aprovar"}
                />
              );
            })}

      <ul className="c-kpis rh-rv">
        <li>
          <Link href="/pauta" className="c-kpi">
            <span className="c-kpi-r">Compromissos hoje</span>
            <span className="c-kpi-v tn">{nPauta ?? "–"}</span>
            <span className="c-kpi-n">{proxima ? `Próximo às ${hm(proxima.start)}` : nPauta ? "Todos encerrados" : "Pauta livre"}</span>
          </Link>
        </li>
        <li>
          <Link href="/assinaturas" className={`c-kpi${urgentes ? " urg" : ""}`}>
            <span className="c-kpi-r">Pedidos de assinatura</span>
            <span className="c-kpi-v tn">{nFila ?? "–"}</span>
            <span className="c-kpi-n">{urgentes ? `${urgentes} urgente${urgentes === 1 ? "" : "s"}` : nFila ? "Na fila" : "Fila em dia"}</span>
          </Link>
        </li>
        <li>
          <a href="#fora" className="c-kpi">
            <span className="c-kpi-r">Servidores de férias</span>
            <span className="c-kpi-v tn">{nFora ?? "–"}</span>
            <span className="c-kpi-n">{nFora ? fora!.agora.map((f) => f.nome.split(" ")[0]).join(", ") : "Equipe completa"}</span>
          </a>
        </li>
        <li>
          <Link href="/pauta/preparo" className={`c-kpi${rp?.alerta ? " atencao" : ""}`}>
            <span className="c-kpi-r">Preparo a conferir</span>
            <span className="c-kpi-v tn">{rp ? nConferirPrep : "–"}</span>
            <span className="c-kpi-n">{rp ? (rp.alerta ? `${rp.alerta} em até 7 dias` : "Próximos 15 dias") : "Não carregado"}</span>
          </Link>
        </li>
      </ul>

            <div className="c-grade">
              <div className="c-principal">
          <section aria-labelledby="pauta" className="rh-rv painel">
            <div className="painel-topo">
              <h2 id="pauta">Pauta de hoje</h2>
              <Link href="/pauta">Próximas duas semanas</Link>
            </div>
            <div className="tabela-rolar">
              <table className="c-pauta">
                <thead>
                  <tr><th>Horário</th><th>Compromisso</th><th>Situação</th><th>Preparo</th></tr>
                </thead>
                <tbody>
                  <tr className="c-grupo"><td colSpan={4}>GABINETE{dia ? <span> {dia.audiencias.length === 1 ? "1 compromisso" : `${dia.audiencias.length} compromissos`}</span> : null}</td></tr>
                  {!dia && <tr><td colSpan={4} className="c-vazio erro">Não foi possível ler a agenda agora.</td></tr>}
                  {dia && dia.audiencias.length === 0 && <tr><td colSpan={4} className="c-vazio">Nenhum compromisso hoje.</td></tr>}
                  {dia?.audiencias.map((a) => {
                    const est = estadoDe(a, agoraMs);
                    const ehProx = proxima?.id === a.id;
                    const pr = prepPorId.get(a.id);
                    return (
                      <tr key={a.id} className={`${est}${ehProx ? " proxima" : ""}`}>
                        <td className="tn c-hora">{hm(a.start)}<small>{hm(a.end)}</small></td>
                        <td>{a.title}<small>{TIPOS[a.tipo]}</small></td>
                        <td><span className={`etq-c ${ehProx ? "verde" : est === "atual" ? "vermelho" : "cinza"}`}>{ehProx ? "Próxima" : est === "atual" ? "Agora" : est === "passou" ? "Encerrada" : "Agendada"}</span></td>
                        <td>
                          {pr ? (
                            <Link href="/pauta/preparo" className={`etq-c ${pr.prep.situacao === "pronta" ? "verde" : pr.prep.situacao === "risco" ? "vermelho" : "ambar"}`}>
                              {pr.prep.situacao === "pendente" && !pr.prep.responsavel ? "Sem responsável" : SIT_PREP[pr.prep.situacao]}
                            </Link>
                          ) : (
                            <span className="muted c-na">Não se aplica</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="c-grupo"><td colSpan={4}>CEJUSC</td></tr>
                  <tr><td colSpan={4} className="c-vazio">A agenda do CEJUSC aparecerá aqui. Disponível em breve.</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          <div className="c-dupla">
            <section aria-labelledby="fila" className="rh-rv painel">
              <div className="painel-topo">
                <h2 id="fila">Fila de assinaturas</h2>
                <Link href="/assinaturas">Ver fila</Link>
              </div>
              <div className="painel-corpo">
                {!fila && <Vazio tom="erro">Não foi possível ler a fila agora.</Vazio>}
                {fila?.pedidos.length === 0 && <Vazio tom="ok">Nenhum pedido pendente. Tudo assinado.</Vazio>}
                {fila?.pedidos.slice(0, 4).map((p, i) => <ItemPedido key={i} p={p} />)}
                {fila && fila.pedidos.length > 4 && <p className="muted mais-n">E mais {fila.pedidos.length - 4} na fila.</p>}
              </div>
            </section>

            <section aria-labelledby="provs" className="rh-rv painel">
              <div className="painel-topo">
                <h2 id="provs">{minhasProv.length ? "Providências para você" : "Providências em aberto"}</h2>
                <Link href={minhasProv.length || !eu.chefia || eu.magistrado ? "/providencias" : "/chefia"}>Acompanhar</Link>
              </div>
              <div className="painel-corpo">
                {!provs && <Vazio tom="erro">Não foi possível ler as providências agora.</Vazio>}
                {provs && provsVer.length === 0 && <Vazio tom="ok">Nenhuma providência em aberto.</Vazio>}
                {provsVer.slice(0, 5).map((p) => {
                  const forte = p.situacao === "cumprida" || p.urgente || p.situacao === "ajuste";
                  return (
                    <div className="item" key={p.id}>
                      <div className="item-t">
                        <span className={`prov-sit ${forte ? "forte" : p.situacao === "andamento" ? "and" : ""}`}>
                          {p.urgente && p.situacao === "pendente" ? "Urgente" : SIT_CURTA[p.situacao] || p.situacao}
                        </span>{" "}
                        {!minhasProv.length && <b>{p.para ? p.para.split(" ")[0] : p.setorDestino || "Setor"}</b>}
                        {!minhasProv.length && " · "}
                        {/* Só o tíquete do catálogo (pedido de 13/12/2026); o texto da mensagem fica nas telas de detalhe. */}
                        {p.comando || "Outro"}
                      </div>
                      <div className="item-m tn">
                        {[p.prazo ? `prazo ${ddmm(p.prazo)}` : "", p.processo].filter(Boolean).join(" · ") || `pedido em ${p.em.slice(0, 5)}`}
                      </div>
                    </div>
                  );
                })}
                {provsVer.length > 5 && <p className="muted mais-n">E mais {provsVer.length - 5}.</p>}
                {nConferir > 0 && !minhasProv.length && <p className="muted mais-n">{nConferir} cumprida{nConferir === 1 ? "" : "s"} para conferir.</p>}
              </div>
            </section>
          </div>
              </div>
              <aside className="c-lateral" aria-label="Consulta rápida">
          {rp && rp.total > 0 && (
            <Link href="/pauta/preparo" className="rh-rv painel c-anel" aria-label={`Preparo das audiências: ${rp.prontas} de ${rp.total} prontas`}>
              <svg width="84" height="84" viewBox="0 0 36 36" aria-hidden="true">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="#EDEDED" strokeWidth="3.5" />
                <circle cx="18" cy="18" r="15.9" fill="none" stroke={rp.alerta ? "#C2180A" : "#1351B4"} strokeWidth="3.5" strokeDasharray={`${Math.round((rp.prontas / rp.total) * 100)} 100`} transform="rotate(-90 18 18)" />
                <text x="18" y="20.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#071D41">{rp.prontas}/{rp.total}</text>
              </svg>
              <span>
                <b>Preparo das audiências</b>
                <small>{rp.total === rp.prontas ? "Todas prontas" : `${rp.prontas} de ${rp.total} prontas`}{rp.alerta ? ` · ${rp.alerta} em até 7 dias` : ""}</small>
                <em>Conferir →</em>
              </span>
            </Link>
          )}

          <section aria-labelledby="sistemas" className="rh-rv painel">
            <div className="painel-topo">
              <h2 id="sistemas">Sistemas</h2>
              <span className="muted c-nota">Abrem em nova aba</span>
            </div>
            <div className="c-sis">
              {atalhos.map((l) => {
                const [sig, cor, fundo] = SELOS[l.sigla || ""] || [String(l.sigla || l.nome).slice(0, 2), "#3B3934", "#ECE9E2"];
                return (
                  <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="c-sis-item">
                    <span className="c-sis-topo">
                      <span className="c-selo" style={{ color: cor, background: fundo, borderColor: cor + "33" }} aria-hidden="true">{sig}</span>
                      <IconeExterno size={13} />
                    </span>
                    <b>{l.sigla === "2º grau" ? "eproc 2º grau" : l.sigla}</b>
                    <span>{descSis(l)}</span>
                  </a>
                );
              })}
            </div>
            <Link href="/sistemas" className="painel-pe">Todos os sistemas e serviços <IconeSeta size={14} /></Link>
          </section>

              </aside>
            </div>
          </div>
        </section>
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl esc" id="agenda" aria-labelledby="t-agenda">
          <div className="rh-wrap">
            <CabSecao n="02" etq="Agenda" a="Compromissos," b="feriados e plantões." id="t-agenda" />
            <div className="rh-duas">
              <div className="c-principal">
          {semana.length > 0 ? (
            <section aria-labelledby="comps" className="painel comps-home">
              <div className="painel-topo">
                <h2 id="comps">Compromissos do juiz em 7 dias</h2>
                <Link href="/compromissos">Ver e registrar</Link>
              </div>
              <ul className="comps-lista painel-corpo">
                {semana.slice(0, 6).map((c) => (
                  <li key={c.id} className={c.data < hoje ? "atrasado" : ""}>
                    <span className="tn comps-q">
                      <b>{c.data === hoje ? "Hoje" : c.data === addDays(hoje, 1) ? "Amanhã" : ddmm(c.data)}</b>
                      {c.inicio ? ` ${c.inicio}` : ""}
                    </span>
                    <span>
                      <span className="comps-tipo">{TIPOS_COMP[c.tipo]}</span> {c.titulo}
                      {c.providencia && <span className="muted"> · {c.providencia}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <section aria-labelledby="comps" className="rh-rv painel comps-home">
              <div className="painel-topo"><h2 id="comps">Compromissos do juiz em 7 dias</h2><Link href="/compromissos">Ver e registrar</Link></div>
              <div className="painel-corpo"><Vazio tom="ok">Nenhum compromisso do juiz nos próximos 7 dias.</Vazio></div>
            </section>
          )}

              </div>
              <div>
          <section aria-labelledby="calendario" className="rh-rv painel cal-home">
            <div className="painel-topo">
              <h2 id="calendario">Feriados, plantões e férias</h2>
            </div>
            <div className="painel-corpo">
              <Calendario
                hoje={hoje}
                extras={unidade.eventos}
                ferias={(mural?.ferias || []).map((f) => ({ nome: f.nome, inicio: f.inicio, fim: f.fim, substituto: f.substituto }))}
                aniversarios={(mural?.aniversarios || []).map((a) => ({ nome: a.nome, dia: a.dia, mes: a.mes }))}
              />
            </div>
          </section>

              </div>
            </div>
          </div>
        </section>
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl" id="gabinete" aria-labelledby="t-gab">
          <div className="rh-wrap">
            <CabSecao n="03" etq="Gabinete" a="Avisos, fotos" b="e quem está na Vara." id="t-gab" />
            <div className="c-grade">
              <div className="c-principal">
          <section aria-labelledby="avisos" className="rh-rv painel avisos-home">
            <div className="painel-topo">
              <h2 id="avisos">Avisos do gabinete</h2>
              <Link href="/avisos">Enviar aviso</Link>
            </div>
            <div className="painel-corpo">
              {!mural && <Vazio tom="erro">Não foi possível ler os avisos agora.</Vazio>}
              {mural?.avisos.length === 0 && <Vazio tom="ok">Nenhum aviso novo.</Vazio>}
              {mural?.avisos.slice(0, 4).map((a, i) => {
                const r = a.id ? resumir(reacoes, a.id, meuEmail) : null;
                const reagi = r ? Object.values(r.porEmoji).some((e) => e.meu) : true;
                return (
                  <AvisoHome
                    key={a.id || i}
                    data={a.data ? longDate(a.data).replace(/^[^,]+, /, "") : ""}
                    categoria={a.categoria}
                    titulo={a.titulo}
                    texto={a.texto}
                    naoLido={!reagi}
                    abertoInicial={i === 0}
                  >
                    {a.id && r && <Reacoes aviso={a.id} inicial={r.porEmoji} eu={eu.nome.split(" ")[0]} />}
                  </AvisoHome>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="fotos" className="rh-rv painel fotos-home">
            <div className="painel-topo">
              <h2 id="fotos">Fotos da comarca</h2>
              <Link href="/fotos">Enviar foto</Link>
            </div>
            <div className="painel-corpo">
              {fotosQuadro.length > 0 ? (
                <Carrossel fotos={fotosQuadro} />
              ) : (
                <Link href="/fotos" className="foto-vazio">Ainda não há fotos no quadro. <b>Envie a primeira</b></Link>
              )}
            </div>
          </section>

              </div>
              <aside className="c-lateral" aria-label="Equipe">
          <section aria-labelledby="fora" className="rh-rv painel equipe">
            <div className="painel-topo">
              <h2 id="fora">Equipe</h2>
              <Link href="/equipe">Organograma</Link>
            </div>
            <div className="painel-corpo">
              {!fora && <Vazio tom="erro">Não foi possível ler a escala agora.</Vazio>}
              {fora && (
                <div className={`eq-hoje${fora.agora.length ? "" : " ok"}`}>
                  <i aria-hidden="true" className={`c-ponto${fora.agora.length ? " ambar" : ""}`} />
                  {fora.agora.length === 0
                    ? "Equipe completa hoje."
                    : fora.agora.map((f, i) => (
                        <span key={f.nome + f.inicio}>
                          {i ? "; " : ""}
                          <b>{f.nome}</b> de férias até {ddmm(f.fim)}
                          {f.substituto ? <> · responde <b>{f.substituto.split(";").map((x) => x.trim()).filter(Boolean).join(", ")}</b></> : null}
                        </span>
                      ))}
                </div>
              )}
              {fora && (
                <>
                  <h3 className="c-h3">Próximas férias</h3>
                  {fora.proximas.length === 0 && <Vazio>Nenhuma férias marcada para os próximos 60 dias.</Vazio>}
                  {fora.proximas.slice(0, 5).map((f) => (
                    <div className="eq-prox" key={f.nome + f.inicio}>
                      <span>
                        <b>{f.nome}</b>
                        {f.substituto ? <span className="muted"> · responde {f.substituto.split(";").map((x) => x.trim()).filter(Boolean).join(", ")}</span> : null}
                      </span>
                      <span className="eq-datas tn">{ddmm(f.inicio)} a {ddmm(f.fim)}</span>
                    </div>
                  ))}
                </>
              )}
              <h3 className="c-h3">Aniversários em {monthName(mesAtual)}</h3>
              {aniversarios.length === 0 && <Vazio>Nenhum aniversário cadastrado neste mês.</Vazio>}
              {aniversarios.map((a) => {
                const ehHoje = a.dia === diaAtual;
                return (
                  <div className={`eq-prox aniv ${ehHoje ? "aniv-hoje" : ""}`} key={a.nome}>
                    <span>
                      <b>{a.nome}</b>
                      {ehHoje ? <span className="aniv-tag">hoje</span> : a.setor ? <span className="muted">, {a.setor.toLowerCase()}</span> : null}
                    </span>
                    <span className="eq-datas tn">{String(a.dia).padStart(2, "0")}/{String(mesAtual).padStart(2, "0")}</span>
                  </div>
                );
              })}
            </div>
          </section>

              </aside>
            </div>
          </div>
        </section>
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl" id="noticias" aria-labelledby="t-not">
          <div className="rh-wrap">
            <CabSecao n="04" etq="Notícias" a="O que saiu" b="nos tribunais." id="t-not" />
      <section aria-labelledby="noticias" className="rh-rv painel noticias-home noticias-largo">
            <div className="painel-topo">
              <h2 id="noticias">Notícias dos tribunais</h2>
            </div>
            <div className="painel-corpo">
              <Suspense fallback={<NoticiasCarregando />}>
                <Noticias />
              </Suspense>
            </div>
          </section>

          </div>
        </section>
      </Camadas>

      <footer className="rh-fim" aria-label="Rodapé do Início">
        <div className="rh-wrap rh-fim-l">
          <div><small>{unidade.tribunal}</small>{unidade.nome}</div>
          <nav aria-label="Atalhos">
            <Link href="/pauta">Pauta</Link>
            <Link href="/assinaturas">Assinaturas</Link>
            <Link href="/orientacoes">Orientações</Link>
            <Link href="/contatos">Contatos</Link>
            {SISTEMAS[0].links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.sigla || l.nome}</a>)}
            <Link href="/privacidade">Privacidade</Link>
          </nav>
        </div>
        <p className="rh-fim-aviso rh-wrap">Não publique peças processuais nem dados de partes neste portal.</p>
        <div className="rh-gig" aria-hidden="true" style={{ fontSize: `min(17vw, ${(165 / Math.max(6, (unidade.comarca || unidade.nomeCurto).length)).toFixed(1)}vw)` }}>{(unidade.comarca || unidade.nomeCurto).split("").map((c, k) => <span key={k} style={{ ["--k" as string]: k }}>{c === " " ? "\u00a0" : c}</span>)}</div>
      </footer>
    </main>
  );
}

