import { maximasDe } from "@/lib/maximasDe";
import { JanelaMaxima } from "@/components/inicio/JanelaMaxima";
import { faltou } from "@/lib/resumoAbas";
import { AvisoLeitura } from "@/components/AvisoLeitura";
import Link from "next/link";
import { Suspense } from "react";
import { getFila, getMural, getPauta, quemEstaFora } from "@/lib/dados";
import { ddmm, hm, longDate, monthName, saudacao, ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { getCompromissos, proximos, TIPOS_COMP } from "@/lib/compromissos";
import { aberta, comOJuiz, comServidor, getProvidencias, ordenarProv } from "@/lib/providencias";
import { ehMeuNome, perfil } from "@/lib/papel";
import { getReacoes, resumir } from "@/lib/reacoes";
import { Reacoes } from "@/components/Reacoes";
import { AvisosInicio } from "@/components/inicio/AvisosInicio";
import { SISTEMAS } from "@/lib/conteudo";
import { getAudienciasPreparo, resumoPreparo } from "@/lib/preparo";
import { SITUACOES as SIT_PREP } from "@/lib/preparo-tipos";
import { TIPOS } from "@/lib/dados";
import { estadoDe } from "@/components/LinhaDoTempo";
import { getFotos } from "@/lib/fotos";
import { AlbumInicio } from "@/components/inicio/AlbumInicio";
import { AgendaInicio } from "@/components/inicio/AgendaInicio";
import { addDays } from "@/lib/datas";
import { requireUser } from "@/lib/user";
import { Noticias, NoticiasCarregando } from "@/components/Noticias";
import { deHoje, getAniversariantes, getModo, getParabens, msgPadrao, recebeFaixa, textoDe } from "@/lib/aniversarios";
import { getUnidade } from "@/lib/unidade";
import { CartaoAniversario, FaixaParabens } from "@/components/Parabens";
import { IconeExterno, IconeEscudo, IconeMonitor, IconeDocumento, IconePessoa, IconePredio } from "@/components/icones";
import { HeroInicio, type Criticos, type Parte } from "@/components/inicio/HeroInicio";
import { acessoRaioX } from "@/lib/papel";
import { rodadaAtual } from "@/lib/raiox";
import { criticos } from "@/lib/raiox-modelo";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { LinhaAba, PeAba } from "@/components/Paisagem";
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
  const mx = await seguro(maximasDe(user));
  const temMaxima = mx ? mx.acompanha || mx.itens.length > 0 : eu.magistrado;
  const fotosQuadro = (fotos || []).filter((f) => f.situacao === "publicada").map((f) => ({ id: f.id, url: f.url, legenda: f.legenda, por: f.por, em: f.em }));
  const rp = preparo ? resumoPreparo(preparo.lista) : null;
  // "Críticos agora" numa janela de vidro da primeira folha (só para quem vê o Raio-X; mesma regra da faixa do layout).
  let crit: Criticos | undefined;
  const rx = await acessoRaioX(user).catch(() => ({ ver: false }));
  if (rx.ver) {
    const atual = await rodadaAtual().catch(() => undefined);
    if (atual) {
      const c = criticos(atual.modelo);
      crit = { criticas: c.filter((x) => x.st === "critico").length, serias: c.filter((x) => x.st === "serio").length, corte: (atual.modelo.dataCorte || "").split("-").reverse().join("/") };
    }
  }
  const meuEmail = user.email.toLowerCase();
  // A mesma conta da Minha mesa: pedidas à pessoa ou assumidas por ela; para o juiz, também as do setor "Juiz".
  const meu = eu.magistrado ? await ehMeuNome(user, eu.nome) : (n: string) => n === eu.nome;
  const minhasProv = ordenarProv((provs || []).filter((p) => (eu.magistrado ? comOJuiz(p, meu) : comServidor(p) && (meu(p.para) || meu(p.responsavel)))));
  // Para conferir: juiz, todas as cumpridas; chefia, as que pediu.
  const pedidasProv = eu.magistrado || eu.chefia
    ? (provs || []).filter((p) => aberta(p) && (eu.magistrado || p.por === eu.nome))
    : [];
  const nConferir = pedidasProv.filter((p) => p.situacao === "cumprida" && !(meu(p.responsavel || p.para) && !meu(p.por))).length;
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
    ...SISTEMAS[0].links.map((l) => ({ ...l, icone: l.sigla === "SEEU" ? <IconeEscudo size={26} /> : l.sigla === "PJe" ? <IconeMonitor size={26} /> : <IconeDocumento size={26} /> })),
    ...SISTEMAS[1].links.map((l) => ({ ...l, icone: l.sigla === "BNMP" ? <IconePessoa size={26} /> : <IconePredio size={26} /> })),
  ];

  const prepPorId = new Map((preparo?.lista || []).map((x) => [x.aud.id, x]));
  const nConferirPrep = rp ? rp.total - rp.prontas : 0;
  const descSis = (l: { sigla?: string; desc: string }) =>
    l.sigla === "PDPJ" ? "SISBAJUD, RENAJUD e outros" : l.sigla === "2º grau" ? "Recursos no TJMG" : l.sigla === "eproc" ? "Processos eletrônicos" : l.sigla === "PJe" ? "Processos antigos" : l.sigla === "BNMP" ? "Mandados de prisão" : l.desc;

  // Minha mesa: o que está com a pessoa (juiz: assinaturas, providências para conferir e as pedidas a ele).
  const mesaFalhou = !provs || (eu.magistrado && !fila);
  const comigo = minhasProv.length + (eu.magistrado ? (nFila || 0) + nConferir : 0);
  const mesaUrg = (eu.magistrado && urgentes > 0) || minhasProv.some((p) => p.urgente);
  const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  const mesaNota = [
    eu.magistrado && nFila ? plural(nFila, "assinatura", "assinaturas") + (urgentes ? ` (${urgentes} urgente${urgentes === 1 ? "" : "s"})` : "") : "",
    eu.magistrado && nConferir ? `${nConferir} para conferir` : "",
    minhasProv.length ? plural(minhasProv.length, "providência", "providências") : "",
  ].filter(Boolean).join(" · ");
  const nomeCurto = eu.nome ? eu.nome.split(" ")[0] : user.firstName || "";
  const partes: Parte[] = [
    { id: "hoje", nome: "Hoje", frase: "A pauta de hoje, quem está de férias e o preparo das audiências.", num: mesaFalhou ? "–" : String(comigo), texto: mesaFalhou ? "não foi possível ler a Minha mesa agora" : comigo ? `com você na Minha mesa${mesaUrg ? " · urgente" : ""}` : "nada com você na Minha mesa" },
    { id: "agenda", nome: "Agenda", frase: "Compromissos do juiz em sete dias e o calendário de feriados, plantões e férias.", num: proxima ? hm(proxima.start) : String(semana.length), texto: proxima ? "próximo compromisso de hoje" : "compromissos do juiz em 7 dias" },
    { id: "gabinete", nome: "Gabinete", frase: "Avisos do gabinete, fotos da comarca e quem está na unidade.", num: mural ? String(mural.avisos.length) : "–", texto: `avisos do gabinete${nFora ? ` · ${nFora} de férias` : ""}` },
    { id: "noticias", nome: "Notícias", frase: "O que saiu no TJMG, no STJ e no STF.", num: "3", texto: "tribunais acompanhados" },
  ];

  // Folha "Hoje" em abas sobre a paisagem, como a Minha mesa (16/12/2026); as folhas e o movimento continuam.
  const abasHoje: AbaPaisagem[] = [
    {
      id: "hoje", titulo: "Hoje na unidade", n: (nPauta || 0), sempre: true, resumo: proxima ? `Próximo às ${hm(proxima.start)}: ${proxima.title}` : nPauta ? "Todos encerrados." : "Pauta livre no gabinete.",
      conteudo: <>
            {/* resumo do dia: só os totais; horários e processos ficam na Pauta */}
            {(() => {
              const turno = (d: Date) => { const h = Number(hm(d).slice(0, 2)); return h < 12 ? 0 : h < 18 ? 1 : 2; };
              const conta = (l: Date[]) => [0, 1, 2].map((t) => l.filter((d) => turno(d) === t).length);
              const desp = dia?.audiencias.filter((a) => a.tipo === "despacho") || [];
              const auds = dia?.audiencias.filter((a) => a.tipo === "crime" || a.tipo === "civel" || a.tipo === "audiencia") || [];
              const outros = dia?.audiencias.filter((a) => a.tipo === "reuniao" || a.tipo === "outro") || [];
              const linhas: [string, string, string, Date[]][] = [
                ["despacho", "despachos", "/pauta", desp.map((a) => a.start)],
                ["audiência no gabinete", "audiências no gabinete", "/pauta", auds.map((a) => a.start)],
              ];
              if (outros.length) linhas.push(["outro compromisso", "outros compromissos", "/pauta", outros.map((a) => a.start)]);
              const prox = (dia?.audiencias || []).map((a) => ({ t: a.start, nome: a.title }))
                .filter((x) => x.t.getTime() > agoraMs).sort((a, b) => a.t.getTime() - b.t.getTime())[0];
              const am = pauta?.dias[1];
              const amAud = am?.audiencias.filter((a) => a.tipo !== "despacho").length || 0;
              const amDesp = am?.audiencias.filter((a) => a.tipo === "despacho").length || 0;
              if (!dia) return <p className="c-vazio erro">Não foi possível ler a agenda agora.</p>;
              return (
                <div className="c-turnos">
                  <table>
                    <thead><tr><th><span className="sr-only">Compromisso</span></th><th>Manhã</th><th>Tarde</th><th>Noite</th></tr></thead>
                    <tbody>
                      {linhas.map(([um, varios, href, l]) => {
                        const n = conta(l);
                        return (
                          <tr key={varios} className={l.length ? "" : "zero"}>
                            <th scope="row"><Link href={href}><b className="tn">{l.length}</b> {l.length === 1 ? um : varios}</Link></th>
                            {n.map((x, k) => <td key={k} className={`tn${x ? "" : " z"}`}>{x || "—"}</td>)}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="c-turnos-pe">
                    <span>{prox ? <>Próximo: <b className="tn">{hm(prox.t)}</b> · {prox.nome}</> : "Nada mais hoje."}</span>
                    {am && <span className="muted">amanhã: {amAud} {amAud === 1 ? "audiência" : "audiências"}{amDesp ? ` · ${amDesp} ${amDesp === 1 ? "despacho" : "despachos"}` : ""}</span>}
                  </p>
                </div>
              );
            })()}
        <PeAba><Link href="/pauta">Ver a pauta</Link></PeAba>
      </>,
    },
    {
      id: "mesa", titulo: "Minha mesa", n: comigo, resumo: comigo ? mesaNota : "Nada com você agora.", alerta: mesaUrg ? "Há urgente" : undefined,
      conteudo: <>
        {eu.magistrado && fila?.pedidos.slice(0, 3).map((p) => <LinhaAba key={`${p.recebido}-${p.processo}`} t={p.ato} d={`Para assinar · pedido por ${p.servidor} · ${p.processo}`} v={p.urgencia || undefined} forte={p.cor === "urgente"} />)}
        {minhasProv.slice(0, 4).map((p) => <LinhaAba key={p.id} t={p.comando || p.descricao} d={`${p.comando ? `${p.descricao} · ` : ""}pedido por ${p.por.split(" ")[0]}`} v={p.prazo ? ddmm(p.prazo) : p.urgente ? "urgente" : undefined} forte={p.urgente || Boolean(p.prazo && p.prazo <= hoje)} />)}
        <PeAba><Link href="/mesa">Abrir a Minha mesa</Link></PeAba>
      </>,
    },
    {
      id: "ferias", tambem: ["fora"], titulo: "Férias", n: nFora || 0, sempre: true, resumo: nFora ? fora!.agora.map((f) => `${f.nome.split(" ")[0]}, até ${ddmm(f.fim)}`).join(" · ") : "Equipe completa hoje.",
      conteudo: <>
        {!fora && <PeAba>Não foi possível ler a escala agora.</PeAba>}
        {fora?.agora.map((f) => <LinhaAba key={f.nome + f.inicio} t={f.nome} d={f.substituto ? `Responde: ${f.substituto.split(";").map((x) => x.trim()).filter(Boolean).join(", ")}` : undefined} v={`até ${ddmm(f.fim)}`} />)}
        {fora?.proximas.slice(0, 5).map((f) => <LinhaAba key={f.nome + f.inicio} t={f.nome} d="Próximas férias" v={`${ddmm(f.inicio)} a ${ddmm(f.fim)}`} />)}
        <PeAba><Link href="/equipe">Ver a equipe</Link></PeAba>
      </>,
    },
    {
      id: "preparo", titulo: "Preparo das audiências", n: nConferirPrep, resumo: !rp ? "Não carregado agora." : nConferirPrep ? `${rp.prontas} de ${rp.total} prontas nos próximos 60 dias` : "Todas prontas.", alerta: rp?.alerta ? `${rp.alerta} em até 7 dias` : undefined,
      conteudo: <>
        {(preparo?.lista || []).filter((x) => x.prep.situacao !== "pronta").slice(0, 6).map((x) => <LinhaAba key={x.prep.id} t={x.aud.title} d={[x.aud.proc, x.prep.responsavel ? `com ${x.prep.responsavel.split(" ")[0]}` : "sem responsável"].filter(Boolean).join(" · ")} v={ddmm(x.dia)} forte={x.alerta} />)}
        <PeAba><Link href="/pauta/preparo">Conferir o preparo{nConferirPrep > 6 ? ` das ${nConferirPrep}` : ""}</Link></PeAba>
      </>,
    },
  ];

  // Folha "Gabinete" em abas, como a folha "Hoje" (16/12/2026).
  const avisosIni = (mural?.avisos || []).slice(0, 6).map((a, i) => {
    const r = a.id ? resumir(reacoes, a.id, meuEmail) : null;
    return {
      id: a.id || `aviso-${i}`, data: a.data ? longDate(a.data).replace(/^[^,]+, /, "") : "", categoria: a.categoria, titulo: a.titulo, texto: a.texto,
      naoLido: r ? !Object.values(r.porEmoji).some((e) => e.meu) : false,
      reacoes: a.id && r ? <Reacoes key={a.id} aviso={a.id} inicial={r.porEmoji} eu={eu.nome.split(" ")[0]} /> : undefined,
    };
  });
  const semReagir = avisosIni.filter((a) => a.naoLido).length;
  const proxFerias = fora?.proximas[0];
  const abasGabinete: AbaPaisagem[] = [
    {
      id: "avisos", titulo: "Avisos do gabinete", n: avisosIni.length, sempre: true, resumo: avisosIni[0]?.titulo || "Nenhum aviso novo.", alerta: semReagir ? `${semReagir} sem a sua reação` : undefined,
      conteudo: <>{avisosIni.length > 0 ? <AvisosInicio avisos={avisosIni} /> : <PeAba>Nenhum aviso novo.</PeAba>}<PeAba><Link href="/avisos">Enviar aviso</Link></PeAba></>,
    },
    {
      id: "fotos", titulo: "Fotos da comarca", n: fotosQuadro.length, sempre: true, valor: fotosQuadro[0] ? <img className="ap-foto" src={fotosQuadro[0].url.replace(/=w\d+$/, "=w320")} alt="" /> : undefined,
      resumo: fotosQuadro.length ? plural(fotosQuadro.length, "foto no quadro", "fotos no quadro") : "Ainda não há fotos no quadro.",
      conteudo: <>{fotosQuadro.length > 0 ? <AlbumInicio fotos={fotosQuadro} /> : <PeAba>Ainda não há fotos no quadro.</PeAba>}<PeAba><Link href="/fotos">Enviar foto</Link></PeAba></>,
    },
    {
      id: "equipe", titulo: "Quem está na unidade", n: nFora || 0, sempre: true, valor: nFora ? undefined : <IconePessoa size={36} />,
      resumo: nFora ? `De férias: ${fora!.agora.map((f) => `${f.nome.split(" ")[0]}, até ${ddmm(f.fim)}`).join(" · ")}` : `Equipe completa hoje.${proxFerias ? ` Próximas férias: ${proxFerias.nome.split(" ")[0]}, ${ddmm(proxFerias.inicio)}.` : ""}`,
      conteudo: <>
        <div className="eqi">
          <div>
            <h3 className="ap-sub">Férias</h3>
            {fora?.agora.map((f) => <LinhaAba key={f.nome + f.inicio} t={f.nome} d={f.substituto ? `Responde: ${f.substituto.split(";").map((x) => x.trim()).filter(Boolean).join(", ")}` : "De férias"} v={`até ${ddmm(f.fim)}`} forte />)}
            {fora?.proximas.slice(0, 6).map((f) => <LinhaAba key={f.nome + f.inicio} t={f.nome} d={f.substituto ? `Responde: ${f.substituto.split(";").map((x) => x.trim()).filter(Boolean).join(", ")}` : undefined} v={`${ddmm(f.inicio)} a ${ddmm(f.fim)}`} />)}
            {fora && !fora.agora.length && !fora.proximas.length && <PeAba>Nenhuma férias marcada para os próximos 60 dias.</PeAba>}
          </div>
          <div>
            <h3 className="ap-sub">Aniversários em {monthName(mesAtual)}</h3>
            {aniversarios.map((a) => <LinhaAba key={a.nome} t={a.nome} d={a.setor || undefined} v={a.dia === diaAtual ? "hoje" : `${String(a.dia).padStart(2, "0")}/${String(mesAtual).padStart(2, "0")}`} forte={a.dia === diaAtual} />)}
            {aniversarios.length === 0 && <PeAba>Nenhum aniversário cadastrado neste mês.</PeAba>}
          </div>
        </div>
        <PeAba><Link href="/equipe">Ver o organograma</Link></PeAba>
      </>,
    },
  ];

  return (
    <main className="pagina inicio c-inicio rh-inicio">
      <Camadas>
        <HeroInicio saudacao={saudacao()} nome={nomeCurto || "bem-vindo"} linha3={linhaHoje(nPauta, proxima?.start)} data={longDate(hoje)} partes={partes} crit={crit} maxima={temMaxima ? <JanelaMaxima sempre={mx ? mx.acompanha : true} iniciais={mx ? mx.itens.map(({ id, limite, comando, descricao, para, responsavel, setorDestino, situacao }) => ({ id, limite, comando, descricao, para, responsavel, setorDestino, situacao })) : null} /> : undefined} />
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl" id="hoje" aria-labelledby="t-hoje">
          <div className="rh-wrap">
            <CabSecao n="01" etq="Hoje" a="A unidade" b="hoje." id="t-hoje" />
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

            <AvisoLeitura />
            <div className="rh-rv"><AbasPaisagem abas={faltou(abasHoje, { hoje: !pauta, mesa: mesaFalhou, ferias: !mural || !!mural.faltaFerias, preparo: !preparo })} rotulo="A unidade hoje" inicial="hoje" /></div>
            <nav className="rh-rv sis" aria-labelledby="sistemas">
              <div className="sis-t"><h2 id="sistemas">Sistemas</h2><Link href="/sistemas">Todos os sistemas e serviços</Link></div>
              <div className="sis-f">
                {atalhos.map((l) => (
                  <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" title="Abre em nova aba">
                    {l.icone}
                    <span><b>{l.sigla === "2º grau" ? "eproc 2º grau" : l.sigla}</b><small>{descSis(l)}</small></span>
                    <IconeExterno size={14} />
                  </a>
                ))}
              </div>
            </nav>
          </div>
        </section>
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl esc" id="agenda" aria-labelledby="t-agenda">
          <div className="rh-wrap">
            <CabSecao n="02" etq="Agenda" a="Compromissos," b="feriados e plantões." id="t-agenda" />
            <div className="rh-rv">
              <AgendaInicio
                hoje={hoje}
                extras={unidade.eventos}
                comps={(comps ? proximos(comps) : []).map((c) => ({ id: c.id, data: c.data, inicio: c.inicio, fim: c.fim, tipo: TIPOS_COMP[c.tipo], titulo: c.titulo, local: c.local, providencia: c.providencia }))}
                ferias={(mural?.ferias || []).map((f) => ({ nome: f.nome, inicio: f.inicio, fim: f.fim, substituto: f.substituto }))}
                aniversarios={(mural?.aniversarios || []).map((x) => ({ nome: x.nome, dia: x.dia, mes: x.mes }))}
                semComps={!comps}
                semFerias={!mural || !!mural.faltaFerias}
              />
            </div>
          </div>
        </section>
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl" id="gabinete" aria-labelledby="t-gab">
          <div className="rh-wrap">
            <CabSecao n="03" etq="Gabinete" a="Avisos, fotos" b="e quem está na unidade." id="t-gab" />
            <div className="rh-rv"><AbasPaisagem abas={faltou(abasGabinete, { avisos: !mural, equipe: !mural || !!mural.faltaFerias })} rotulo="Gabinete" inicial="avisos" /></div>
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

