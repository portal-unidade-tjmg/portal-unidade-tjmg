import type { Metadata } from "next";
import Link from "next/link";
import { authConfigured, demoMode } from "@/lib/config";
import { advogadoCadastrado, janela, meusPedidos, SITUACAO_OAB } from "@/lib/oab";
import { getForum, type Contato } from "@/lib/forum";
import { getUnidade } from "@/lib/unidade";
import { entrarOAB, sairOAB } from "@/app/acoes";
import { IconeGoogle, IconeCalendario, IconeFila, IconeSeta, IconeRelogio, IconePredio, IconeEscudo } from "@/components/icones";
import { MenuCircular } from "@/components/MenuCircular";
import { ITENS_OAB, sessaoOAB } from "@/components/OabShell";
import { Camadas } from "@/components/inicio/Camadas";
import { HeroInicio, type Parte } from "@/components/inicio/HeroInicio";
import { longDate, saudacao, ymd } from "@/lib/datas";
import { listarDespachos, type DespachoMarcado } from "@/lib/despachos";
import { CancelarDespacho } from "@/components/CancelarDespacho";
import { cancelarMeuDespacho } from "./despacho/acao";

export const metadata: Metadata = { title: "Área da advocacia" };
export const dynamic = "force-dynamic";

/** Cabeçalho de folha, como no Início: número grande desenhado, etiqueta e título em duas linhas. */
function CabSecao({ n, etq, a, b, id }: { n: string; etq: string; a: string; b: string; id: string }) {
  return (
    <div className="rh-bl-h">
      <svg className="rh-md" viewBox="0 0 400 260" aria-hidden="true"><text x="200" y="215" textAnchor="middle">{n}</text></svg>
      <span className="etq-pg">{etq}</span>
      <h2 className="rh-tt" id={id}><span><span>{a}</span></span> <span><span>{b}</span></span></h2>
    </div>
  );
}


function Lista({ itens, tipo }: { itens: Contato[]; tipo?: "tel" | "mail" }) {
  return (
    <ul className="oab-ficha">
      {itens.map((c) => (
        <li key={c.rot}>
          <span className="rot">{c.rot}</span>
          {c.valor ? (
            tipo === "mail" ? <a href={`mailto:${c.valor}`}>{c.valor}</a> : tipo === "tel" ? <a href={`tel:${c.valor.replace(/\D/g, "")}`} className="tn">{c.valor}</a> : <b>{c.valor}</b>
          ) : (
            <span className="falta">a confirmar</span>
          )}
          {c.obs && <small>{c.obs}</small>}
        </li>
      ))}
    </ul>
  );
}

/**
 * Painel do Advogado em folhas (14/12/2026), no formato do Início: topo escuro com a pintura,
 * e uma folha para cada assunto — Despacho, Prioridades e O Fórum (endereço, horários, telefones e e-mails).
 */
export default async function AreaOAB() {
  const { email, nome } = await sessaoOAB();
  const j = janela();
  const cadastrado = await advogadoCadastrado(email);
  const pedidos = email ? await meusPedidos(email).catch(() => []) : [];
  const primeiro = nome ? nome.split(" ")[0] : "";
  const [u, FORUM] = await Promise.all([getUnidade(), getForum()]);
  const lugar = u.comarca || u.nomeCurto;
  // Minha mesa (14/12/2026): os despachos marcados e os pedidos de prioridade do advogado, com a situação de cada um.
  const despachos: DespachoMarcado[] = !email ? [] : demoMode
    ? [{ id: "demo1", titulo: "Despacho (videoconferência)", inicio: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 11) + "17:10:00.000Z", fim: "", email, processo: "5000999-33.2026.8.13.0000", descricao: "" }]
    : (await listarDespachos(email.toLowerCase()).catch(() => null)) || [];
  const abertos = pedidos.filter((p) => p.situacao === "fila" || p.situacao === "apreciacao").length;
  const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const PASSOS = ["fila", "apreciacao", "concluido"] as const;

  const partes: Parte[] = [
    { id: "mesa", nome: "Minha mesa", frase: "Seus despachos marcados e o andamento dos seus pedidos de prioridade, num lugar só.", num: String(despachos.length + abertos), texto: email ? `${despachos.length} despacho${despachos.length === 1 ? "" : "s"} · ${abertos} pedido${abertos === 1 ? "" : "s"} em aberto` : "entre para ver os seus pedidos" },
    { id: "despacho", nome: "Despacho", frase: "Agende um despacho com o juiz em horário livre. Pedido de prioridade legal vai direto ao gabinete.", num: "1", texto: "despacho por advogado de cada vez" },
    // Indicação mensal só para os cadastrados (14/12/2026); os demais não veem nada dela.
    ...(cadastrado ? [{ id: "prioridades", nome: "Prioridades", frase: "Indique, do dia 1º ao 9, até três processos que precisam andar com prioridade.", num: j.aberto ? "aberto" : "fechado", texto: j.aberto ? `envio até ${j.fechaEm}` : `reabre em ${j.reabreEm}` }] : []),
    { id: "forum", nome: "O Fórum", frase: "Endereço, horário de atendimento, telefones e e-mails da Secretaria e do Gabinete.", num: "12h", texto: "abre de segunda a sexta, até as 18h" },
  ];
  const acoes = [
    { href: "/oab/despacho", rot: "Agendar despacho", ic: <IconeRelogio size={19} />, urg: true },
    ...(cadastrado ? [{ href: "/oab/prioridades", rot: "Indicar prioridades", ic: <IconeFila size={19} /> }] : []),
    ...(FORUM.mapa ? [{ href: FORUM.mapa, rot: "Como chegar", ic: <IconePredio size={19} /> }] : []),
    { href: "/privacidade", rot: "Privacidade", ic: <IconeEscudo size={19} /> },
  ];

  return (
    <div className="casca oab-casca">
      <div className="casca-main">
        <header className="topo topo-d">
          <div className="topo-d-in">
            <MenuCircular itens={cadastrado ? ITENS_OAB : ITENS_OAB.filter((i) => i.href !== "/oab/prioridades")} aoSair={email && !demoMode ? sairOAB : undefined} podeSair={Boolean(email && !demoMode)} />
            <div className="id-d">
              <Link href="/oab" className="marca-d" aria-label={`Início da área da advocacia — TJMG, ${u.nome}`}><b>TJMG</b><i aria-hidden="true">·</i>{lugar}</Link>
              <span className="eu-d" title={email || undefined}>
                Painel do Advogado
                {email && !demoMode && (
                  <form action={sairOAB} className="sair-d">
                    <span aria-hidden="true">·</span>
                    <button type="submit">Sair</button>
                  </form>
                )}
              </span>
            </div>
          </div>
        </header>

        <main className="pagina inicio c-inicio rh-inicio oab-folhas">
          <Camadas>
            <HeroInicio
              rotulo="Painel do Advogado"
              saudacao={saudacao()}
              nome={primeiro ? `Dr(a). ${primeiro}` : "advocacia"}
              linha3={`${u.nomeCurto}.`}
              data={longDate(ymd())}
              partes={partes}
              acoes={acoes}
              busca={false}
            />
            <div className="folga" aria-hidden="true" />

            <section className="cam rh-bl" id="mesa" aria-labelledby="t-mesa">
              <div className="rh-wrap">
                <CabSecao n="01" etq="Minha mesa" a="Seus despachos" b="e seus pedidos." id="t-mesa" />
                {!email ? (
                  <section className="rh-rv painel oab-cx">
                    <h3>Entre para ver a sua mesa</h3>
                    <p>Com a conta Google, aparecem aqui os seus despachos marcados e o andamento dos seus pedidos de prioridade.</p>
                    {authConfigured && <form action={entrarOAB}><button className="btn btn-principal" type="submit"><IconeGoogle />Entrar com Google</button></form>}
                  </section>
                ) : (
                  <>
                    {/* um despacho por vez: faixa compacta, em forma de bilhete (14/12/2026) */}
                    <section className="rh-rv painel oab-bilhete" id="mesa-desp" aria-label="Seu despacho marcado">
                      {despachos[0] ? (() => {
                        const d = despachos[0];
                        const dt = new Date(d.inicio);
                        const tz = { timeZone: "America/Sao_Paulo" } as const;
                        const presencial = /presencial/i.test(d.titulo);
                        return (
                          <>
                            <div className="oab-b-data" aria-hidden="true">
                              <small>{dt.toLocaleDateString("pt-BR", { ...tz, weekday: "short" }).replace(".", "")}</small>
                              <b className="tn">{dt.toLocaleDateString("pt-BR", { ...tz, day: "2-digit" })}</b>
                              <small>{dt.toLocaleDateString("pt-BR", { ...tz, month: "short" }).replace(".", "")}</small>
                            </div>
                            <div className="oab-b-txt">
                              <span className="oab-m-tipo">Seu despacho marcado</span>
                              <b className="oab-b-hora">{quando(d.inicio)}</b>
                              <span className="oab-m-p tn">{d.processo || "sem processo informado"}</span>
                              <span className="oab-m-o">{presencial ? "Presencial, no gabinete do juiz (Fórum)" : "Por videoconferência"}</span>
                            </div>
                            <div className="oab-b-acoes">
                              {!presencial && u.linkVideo && <a href={u.linkVideo} target="_blank" rel="noreferrer" className="btn btn-principal">Entrar na videoconferência</a>}
                              <CancelarDespacho id={d.id} acao={cancelarMeuDespacho} />
                            </div>
                          </>
                        );
                      })() : (
                        <>
                          <div className="oab-b-data vazio" aria-hidden="true"><IconeCalendario size={26} /></div>
                          <div className="oab-b-txt">
                            <span className="oab-m-tipo">Seu despacho</span>
                            <b className="oab-b-hora">Nenhum despacho marcado</b>
                            <span className="oab-m-o">Um despacho por advogado de cada vez.</span>
                          </div>
                          <div className="oab-b-acoes"><Link href="/oab/despacho" className="btn btn-principal">Agendar despacho <IconeSeta size={15} /></Link></div>
                        </>
                      )}
                    </section>

                    <section className="rh-rv painel oab-cx oab-pedidos" id="mesa-prior" aria-label="Seus pedidos de prioridade">
                      <h3>Pedidos de prioridade{pedidos.length > 0 && <small className="oab-ped-cont">{abertos} em aberto · {pedidos.length - abertos} analisado{pedidos.length - abertos === 1 ? "" : "s"}</small>}</h3>
                      {pedidos.length ? (
                        <ul className="oab-ped">
                          {pedidos.map((p, i) => {
                            const nega = p.situacao === "sem_prioridade";
                            const fila = p.situacao === "ordem_prioridades";
                            const k = nega || fila ? 2 : PASSOS.indexOf(p.situacao as (typeof PASSOS)[number]);
                            return (
                              <li key={i}>
                                <div className="oab-ped-id">
                                  <span className={`oab-ped-tag ${p.tipo}`}>{p.tipo === "mensal" ? "Indicação do mês" : "Prioridade legal"}</span>
                                  <b className="oab-m-p tn">{p.processo}</b>
                                  <span className="oab-m-o">
                                    {[p.categoria, `pedido em ${p.quando}`, p.despacho && `despacho em ${p.despacho}`].filter(Boolean).join(" · ")}
                                  </span>
                                  {p.motivo && <span className="oab-m-o oab-ped-mot">{p.motivo}</span>}
                                </div>
                                {fila && (
                                  <p className="oab-ped-nao ordem" role="note">
                                    Dr(a)., o processo tem prioridade legal, mas não foi demonstrada a urgência concreta que justifique a análise antes dos demais. Ele seguirá a <b>ordem cronológica de conclusão das demais prioridades legais</b> (art. 12, § 3º, do CPC).
                                  </p>
                                )}
                                {nega && (
                                  <p className="oab-ped-nao" role="note">
                                    Dr(a)., o pedido foi analisado e não configura prioridade legal. O processo seguirá o fluxo do <b>art. 12 do CPC</b>, pela ordem cronológica de conclusão.
                                  </p>
                                )}
                                <ol className="oab-passo" aria-label={`Situação: ${SITUACAO_OAB[p.situacao]}`}>
                                  {PASSOS.map((x, n) => (
                                    <li key={x} className={n < k ? "feito" : n === k ? (nega ? "agora nao" : fila ? "agora ordem" : "agora") : ""}>
                                      <i aria-hidden="true">{n < k ? "✓" : nega && n === 2 ? "!" : fila && n === 2 ? "✓" : n + 1}</i>
                                      <span>{nega && n === 2 ? SITUACAO_OAB.sem_prioridade : fila && n === 2 ? SITUACAO_OAB.ordem_prioridades : SITUACAO_OAB[x]}</span>
                                    </li>
                                  ))}
                                </ol>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="muted">Nenhum pedido nos últimos dois meses.</p>
                      )}
                      <p className="muted oab-leg">"Na fila" = recebido; "Em apreciação" = a equipe está cuidando; "Concluído" = analisado pelo Juízo; "Sem prioridade legal" = o processo segue a ordem do art. 12 do CPC. A prioridade legal (réu preso, idoso, doença grave…) se pede na folha Despacho.</p>
                    </section>
                  </>
                )}
              </div>
            </section>
            <div className="folga" aria-hidden="true" />

            {/* Despacho (14/12/2026): texto aberto na folha, sem caixa; a prioridade legal mora aqui,
                porque muitas vezes o advogado despacha justamente para pedir prioridade. */}
            <section className="cam rh-bl esc" id="despacho" aria-labelledby="t-desp">
              <div className="rh-wrap">
                <CabSecao n="02" etq="Despacho" a="Despacho" b="com o Juízo." id="t-desp" />
                <div className="oab-duas">
                  <div className="rh-rv oab-aberto">
                    {!email ? (
                      <>
                        <p className="oab-ab-lead">Entre com a sua conta Google para agendar um despacho. Não é preciso cadastro.</p>
                        {authConfigured ? (
                          <form action={entrarOAB}><button className="btn btn-principal" type="submit"><IconeGoogle />Entrar com Google</button></form>
                        ) : <p className="erro">O login ainda não foi configurado.</p>}
                      </>
                    ) : (
                      <>
                        <p className="oab-ab-lead">Escolha um horário livre na agenda do Juízo, por videoconferência ou no Fórum.</p>
                        <Link href="/oab/despacho" className="btn btn-principal">Ver horários livres <IconeSeta size={15} /></Link>
                      </>
                    )}
                    <ol className="oab-ab-passos">
                      <li><b className="tn">1</b><span>Escolha o dia e o horário livre.</span></li>
                      <li><b className="tn">2</b><span>Informe o processo e o assunto.</span></li>
                      <li><b className="tn">3</b><span>Receba a confirmação por e-mail, com o link da videoconferência.</span></li>
                    </ol>
                    <p className="oab-ab-nota">Um despacho por advogado de cada vez. Para cancelar, use o link do e-mail de confirmação.</p>
                  </div>
                  <div className="rh-rv oab-aberto" id="prioridade-legal">
                    <span className="oab-ab-rot">Prioridade legal</span>
                    <p className="oab-ab-lead">Vai despachar para pedir prioridade?</p>
                    <p className="oab-ab-nota">Saiba que o pedido de prioridade legal é <b>encaminhado direto ao gabinete</b>, que o analisa sem necessidade de despacho. Se ainda assim quiser despachar, é só escolher na tela de despacho.</p>
                    <ul className="oab-ab-chips" aria-label="Exemplos de prioridade legal">
                      {["Réu preso", "Pessoa idosa", "Doença grave", "Pessoa com deficiência", "Criança e adolescente", "Violência doméstica"].map((x) => <li key={x}>{x}</li>)}
                    </ul>
                    <p className="oab-ab-nota">A prioridade legal não passa o processo à frente de todos: entre as prioridades vale a ordem cronológica (art. 12, § 3º, do CPC). Para ser analisado antes, demonstre a <b>urgência concreta</b> do caso (art. 12, § 2º, IX).</p>
                    <Link href="/oab/despacho" className="btn btn-linha">Pedir prioridade legal <IconeSeta size={15} /></Link>
                  </div>
                </div>
              </div>
            </section>
            <div className="folga" aria-hidden="true" />

            {/* Indicação mensal: só para os advogados cadastrados no Juízo; os demais não veem esta folha. */}
            {cadastrado && (
              <>
                <section className="cam rh-bl" id="prioridades" aria-labelledby="t-prior">
                  <div className="rh-wrap">
                    <CabSecao n="03" etq="Prioridades" a="Prioridades" b="do mês." id="t-prior" />
                    <div className="rh-rv oab-aberto oab-ab-larga">
                      <p className="oab-ab-lead">Do dia 1º ao 9 de cada mês, indique até três processos que precisam de movimentação prioritária.</p>
                      <span className={`selo-prazo ${j.aberto ? "aberto" : "fechado"}`}>{j.aberto ? `Envio aberto até ${j.fechaEm}` : `Envio encerrado. Reabre em ${j.reabreEm}`}</span>
                      <Link href="/oab/prioridades" className="btn btn-principal">Indicar prioridades <IconeSeta size={15} /></Link>
                    </div>
                  </div>
                </section>
                <div className="folga" aria-hidden="true" />
              </>
            )}

            <section className="cam rh-bl esc" id="forum" aria-labelledby="t-forum">
              <div className="rh-wrap">
                <CabSecao n={cadastrado ? "04" : "03"} etq="O Fórum" a="Endereço, horário" b="e contatos." id="t-forum" />
                <div className="oab-forum">
                  <section className="rh-rv painel oab-cx">
                    <h3>Endereço</h3>
                    <p className="oab-end">{FORUM.nome && <b>{FORUM.nome}</b>}{FORUM.endereco || <span className="falta">a confirmar</span>}{u.comarca && <><br />{u.comarca}/{u.uf}</>}{FORUM.cep && <><br />CEP {FORUM.cep}</>}</p>
                    {FORUM.mapa && <a href={FORUM.mapa} target="_blank" rel="noreferrer" className="btn btn-linha">Como chegar <IconeSeta size={15} /></a>}
                  </section>
                  <section className="rh-rv painel oab-cx">
                    <h3>Horário</h3>
                    <Lista itens={FORUM.horarios} />
                  </section>
                  <section className="rh-rv painel oab-cx">
                    <h3>Telefones</h3>
                    <Lista itens={FORUM.telefones} tipo="tel" />
                  </section>
                  <section className="rh-rv painel oab-cx">
                    <h3>E-mails</h3>
                    <Lista itens={FORUM.emails} tipo="mail" />
                  </section>
                </div>
              </div>
            </section>
          </Camadas>

          <footer className="rh-fim" aria-label="Rodapé da área da advocacia">
            <div className="rh-wrap rh-fim-l">
              <div><small>{u.tribunal}</small>{u.nome}</div>
              <nav aria-label="Atalhos">
                <Link href="/oab/despacho">Despacho</Link>
                <Link href="/oab/prioridades">Prioridades</Link>
                {FORUM.mapa && <a href={FORUM.mapa} target="_blank" rel="noreferrer">Como chegar</a>}
                <Link href="/privacidade">Privacidade</Link>
              </nav>
            </div>
            <p className="rh-fim-aviso rh-wrap">Atendimento ao público: {FORUM.horarios[0].valor.replace(/^S/, "s")}.</p>
            <div className="rh-gig" aria-hidden="true">{lugar.split("").map((c, k) => <span key={k} style={{ ["--k" as string]: k }}>{c === " " ? " " : c}</span>)}</div>
          </footer>
        </main>
      </div>
    </div>
  );
}
