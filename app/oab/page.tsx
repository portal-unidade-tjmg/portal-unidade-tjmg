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
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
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
    { id: "despacho", nome: "Despacho e prioridade", frase: "Agende um despacho com o juiz em horário livre. Pedido de prioridade legal vai direto ao gabinete.", num: "1", texto: "despacho por advogado de cada vez" },
    { id: "forum", nome: "O Fórum", frase: "Endereço, horário de atendimento, telefones e e-mails da Secretaria e do Gabinete.", num: "12h", texto: "abre de segunda a sexta, até as 18h" },
  ];
  const acoes = [
    { href: "/oab/despacho", rot: "Agendar despacho", ic: <IconeRelogio size={19} />, urg: true },
    ...(cadastrado ? [{ href: "/oab/prioridades", rot: "Indicar prioridades", ic: <IconeFila size={19} /> }] : []),
    ...(FORUM.mapa ? [{ href: FORUM.mapa, rot: "Como chegar", ic: <IconePredio size={19} /> }] : []),
    { href: "/privacidade", rot: "Privacidade", ic: <IconeEscudo size={19} /> },
  ];

  // Folhas em abas sobre a paisagem, como no portal da equipe (16/12/2026); as folhas continuam.
  const listaPedidos = (l: typeof pedidos) => (
    <ul className="oab-ped">
      {l.map((p, i) => {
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
  );
  const emCurso = pedidos.filter((p) => p.situacao === "fila" || p.situacao === "apreciacao"), analisados = pedidos.filter((p) => !emCurso.includes(p));
  const tz = { timeZone: "America/Sao_Paulo" } as const;
  const d0 = despachos[0], q0 = d0 && new Date(d0.inicio), video0 = d0 && !/presencial/i.test(d0.titulo);
  const diaDe = (d: Date) => d.toLocaleDateString("sv-SE", tz);
  const falta = q0 ? (diaDe(q0) === ymd() ? "É hoje" : diaDe(q0) === diaDe(new Date(Date.now() + 86400000)) ? "É amanhã" : undefined) : undefined;
  const abasMesa: AbaPaisagem[] = [
    {
      id: "despacho-marcado", titulo: "Seu despacho", sempre: true, valor: q0 ? q0.toLocaleDateString("pt-BR", { ...tz, day: "2-digit", month: "2-digit" }) : "0",
      resumo: q0 ? `${q0.toLocaleDateString("pt-BR", { ...tz, weekday: "long" }).replace(/^./, (c) => c.toUpperCase())}, às ${q0.toLocaleTimeString("pt-BR", { ...tz, hour: "2-digit", minute: "2-digit" })}, ${video0 ? "por videoconferência" : "no Fórum"}` : "Nenhum marcado. Um por advogado de cada vez.",
      alerta: falta,
      conteudo: <div className="ap-c"><div className="oab-bilhete">{despachos[0] ? (() => {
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
                            <b className="oab-b-hora">Nenhum despacho marcado</b>
                            <span className="oab-m-o">Um despacho por advogado de cada vez.</span>
                          </div>
                          <div className="oab-b-acoes"><Link href="/oab/despacho" className="btn btn-principal">Agendar despacho <IconeSeta size={15} /></Link></div>
                        </>
                      )}</div></div>,
    },
    { id: "em-curso", titulo: "Pedidos em andamento", n: emCurso.length, resumo: emCurso[0] ? `${emCurso[0].processo}: ${SITUACAO_OAB[emCurso[0].situacao].toLowerCase()}` : "Nenhum pedido em aberto.", conteudo: <div className="ap-c">{listaPedidos(emCurso)}<p className="muted oab-leg">Na fila: recebido. Em apreciação: a equipe está cuidando.</p></div> },
    { id: "analisados", titulo: "Pedidos analisados", n: analisados.length, resumo: analisados.length ? "Nos últimos dois meses, com a resposta do Juízo." : "Nenhum nos últimos dois meses.", conteudo: <div className="ap-c">{listaPedidos(analisados)}</div> },
  ];
  const abasJuizo: AbaPaisagem[] = [
    {
      id: "agendar", titulo: "Agendar despacho", valor: <IconeCalendario size={34} />, resumo: "Em horário livre, por videoconferência ou no Fórum.",
      conteudo: (
        <div className="ap-c oab-aba">
          <ol className="oab-tres">
            <li><b className="tn">1</b><span>Escolha o dia e o horário livre.</span></li>
            <li><b className="tn">2</b><span>Informe o processo e o assunto.</span></li>
            <li><b className="tn">3</b><span>Receba a confirmação por e-mail, com o link da videoconferência.</span></li>
          </ol>
          {email ? <Link href="/oab/despacho" className="btn btn-principal">Ver horários livres <IconeSeta size={15} /></Link>
            : authConfigured ? <form action={entrarOAB}><button className="btn btn-principal" type="submit"><IconeGoogle />Entrar com Google</button></form>
            : <p className="erro">O login ainda não foi configurado.</p>}
          <p className="oab-aba-nota">{email ? "" : "Não é preciso cadastro, só a conta Google. "}Um despacho por advogado de cada vez. Para cancelar, use o link do e-mail de confirmação.</p>
        </div>
      ),
    },
    {
      id: "prioridade-legal", titulo: "Pedir prioridade legal", valor: <IconeEscudo size={34} />, resumo: "Vai direto ao gabinete, sem necessidade de despacho.",
      conteudo: (
        <div className="ap-c oab-aba">
          <ul className="oab-ab-chips" aria-label="Exemplos de prioridade legal">
            {["Réu preso", "Pessoa idosa", "Doença grave", "Pessoa com deficiência", "Criança e adolescente", "Violência doméstica"].map((x) => <li key={x}>{x}</li>)}
          </ul>
          <p>A prioridade legal não passa o processo à frente de todos: entre as prioridades vale a ordem cronológica (art. 12, § 3º, do CPC). Para ser analisado antes, demonstre a <b>urgência concreta</b> do caso (art. 12, § 2º, IX).</p>
          <Link href="/oab/despacho" className="btn btn-principal">Pedir prioridade legal <IconeSeta size={15} /></Link>
          <p className="oab-aba-nota">Se ainda assim quiser despachar, é só escolher na tela seguinte.</p>
        </div>
      ),
    },
    ...(cadastrado ? [{
      id: "prioridades", titulo: "Prioridades do mês", valor: <IconeFila size={34} />, resumo: "Até três processos por mês, do dia 1º ao 9.", alerta: j.aberto ? `Envio aberto até ${j.fechaEm}` : undefined,
      conteudo: (
        <div className="ap-c oab-aba">
          <p>Do dia 1º ao 9 de cada mês, indique até três processos que precisam de movimentação prioritária.</p>
          <span className={`selo-prazo ${j.aberto ? "aberto" : "fechado"}`}>{j.aberto ? `Envio aberto até ${j.fechaEm}` : `Envio encerrado. Reabre em ${j.reabreEm}`}</span>
          <Link href="/oab/prioridades" className={`btn ${j.aberto ? "btn-principal" : "btn-linha"}`}>{j.aberto ? "Indicar prioridades" : "Ver como funciona"} <IconeSeta size={15} /></Link>
        </div>
      ),
    }] : []),
  ];
  const tels = FORUM.telefones.filter((c) => c.valor), mails = FORUM.emails.filter((c) => c.valor);
  const abasForum: AbaPaisagem[] = [
    { id: "endereco", titulo: "Endereço", valor: <IconePredio size={34} />, resumo: FORUM.endereco || "A confirmar com a unidade.", conteudo: <div className="ap-c oab-aba"><p className="oab-end">{FORUM.nome && <b>{FORUM.nome}</b>}{FORUM.endereco || <span className="falta">a confirmar</span>}{u.comarca && <><br />{u.comarca}/{u.uf}</>}{FORUM.cep && <><br />CEP {FORUM.cep}</>}</p>{FORUM.mapa && <a href={FORUM.mapa} target="_blank" rel="noreferrer" className="btn btn-linha">Como chegar <IconeSeta size={15} /></a>}</div> },
    { id: "horario", titulo: "Horário", valor: <IconeRelogio size={34} />, resumo: FORUM.horarios[0].valor, conteudo: <div className="ap-c"><Lista itens={FORUM.horarios} /></div> },
    { id: "telefones", titulo: "Telefones", sempre: true, n: tels.length, resumo: tels[0] ? [tels[0].rot, tels[0].valor].filter(Boolean).join(": ") : "A confirmar com a unidade.", conteudo: <div className="ap-c"><Lista itens={FORUM.telefones} tipo="tel" /></div> },
    { id: "emails", titulo: "E-mails", sempre: true, n: mails.length, resumo: mails.map((c) => c.rot || c.valor).join(", ") || "A confirmar com a unidade.", conteudo: <div className="ap-c"><Lista itens={FORUM.emails} tipo="mail" /></div> },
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
                  <div className="rh-rv"><AbasPaisagem abas={abasMesa} rotulo="Sua mesa" inicial="despacho-marcado" /></div>
                )}
              </div>
            </section>
            <div className="folga" aria-hidden="true" />

            {/* Despacho e prioridade na mesma folha, em abas (16/12/2026): muitas vezes o advogado despacha justamente para pedir prioridade.
                A indicação mensal é só para os cadastrados; os demais não veem a aba. */}
            <section className="cam rh-bl esc" id="despacho" aria-labelledby="t-desp">
              <div className="rh-wrap">
                <CabSecao n="02" etq="Despacho e prioridade" a="Fale com" b="o Juízo." id="t-desp" />
                <div className="rh-rv"><AbasPaisagem abas={abasJuizo} rotulo="Despacho e prioridade" inicial="agendar" /></div>
              </div>
            </section>
            <div className="folga" aria-hidden="true" />

            <section className="cam rh-bl" id="forum" aria-labelledby="t-forum">
              <div className="rh-wrap">
                <CabSecao n="03" etq="O Fórum" a="Endereço, horário" b="e contatos." id="t-forum" />
                <div className="rh-rv"><AbasPaisagem abas={abasForum} rotulo="O Fórum" inicial="endereco" /></div>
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
