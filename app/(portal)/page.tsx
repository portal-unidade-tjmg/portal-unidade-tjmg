import { maximasDe } from "@/lib/maximasDe";
import { acessoPlantao } from "@/lib/plantao-expedientes";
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
import { MesaConteudo } from "./mesa/Mesa";
import { QuatroSemanas, type DiaQS } from "@/components/inicio/QuatroSemanas";
import Caixa from "@/components/Caixa";
import { listarDespachos } from "@/lib/despachos";
import { getPrioridades } from "@/lib/oab";
import { getNumeros, rotuloMes } from "@/lib/numeros";
import type { Situacao as SitChip } from "@/components/Chips";
import { InicioNovo, type CartaoNovo } from "@/components/inicio/InicioNovo";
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
export default async function Inicio({ searchParams }: { searchParams: Promise<{ ag?: string; ev?: string; de?: string }> }) {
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
  const paraConferir = pedidasProv.filter((p) => p.situacao === "cumprida" && !(meu(p.responsavel || p.para) && !meu(p.por)));
  const nConferir = paraConferir.length;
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
        {paraConferir.slice(0, 3).map((p) => <LinhaAba key={`conf-${p.id}`} t={p.comando || p.descricao} d={`Para conferir · cumprida por ${(p.responsavel || p.para).split(" ")[0]}`} v="conferir" />)}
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
  const em7 = addDays(hoje, 7);
  const nComps7 = comps ? proximos(comps).filter((c) => c.data <= em7).length : 0;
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

  // Início no layout da prévia: cartões "Agora" e Sua mesa, só com dados que já são lidos acima.
  // Parado na fila comum: providência urgente, ainda sem responsável, pedida há mais de 12 horas.
  const idadeH = (em: string) => { const m = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/.exec(em); return m ? (agoraMs - Date.parse(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00-03:00`)) / 36e5 : 0; };
  const parados = (provs || []).filter((p) => comServidor(p) && p.urgente && !p.para && !p.responsavel && idadeH(p.em) > 12);
  // Advocacia: prioridades indicadas no mês e despachos marcados para os próximos 7 dias.
  const [prioMes, despSemana, numerosT] = await Promise.all([seguro(getPrioridades(hoje.slice(0, 7))), seguro(listarDespachos(undefined, 7)), seguro(getNumeros())]);
  const nPrio = prioMes?.itens.length || 0, nDesp = despSemana?.length || 0;
  const ultimoMesNum = numerosT?.meses.length ? numerosT.meses.map((m) => m.mes).sort().slice(-1)[0] : "";

  // Próximas quatro semanas, da segunda-feira desta semana em diante.
  const diaSem = (new Date(`${hoje}T12:00:00-03:00`).getUTCDay() + 6) % 7;
  const pauta4 = await seguro(getPauta(addDays(hoje, -diaSem), 28));
  const sitDe = new Map<string, SitChip>((preparo?.lista || []).map((x) => [x.aud.id, x.prep.situacao === "pronta" ? "pronta" : x.prep.situacao === "risco" ? "risco" : x.alerta ? "atencao" : "pendente"]));
  const dias4: DiaQS[] = (pauta4?.dias || []).map((d) => {
    const auds = d.audiencias.filter((a) => a.tipo === "crime" || a.tipo === "civel" || a.tipo === "audiencia");
    return { ymd: d.ymd, n: auds.length, rotulo: d.rotulos[0], auds: auds.map((a) => ({ id: a.id, hora: hm(a.start), tipo: TIPOS[a.tipo], proc: a.proc || "", sit: sitDe.get(a.id) || null })) };
  });
  // Aniversário de colega hoje: primeira linha do "Agora". Quem pediu para não aparecer já vem fora da lista.
  const meuNome = (eu.nome || "").trim().toLowerCase();
  const anivDia = aniversarios.filter((a) => a.dia === diaAtual && a.nome.trim().toLowerCase() !== meuNome);
  const nomesAniv = anivDia.map((a) => a.nome.split(" ")[0]);
  const listaAniv = nomesAniv.length > 1 ? `${nomesAniv.slice(0, -1).join(", ")} e ${nomesAniv[nomesAniv.length - 1]}` : nomesAniv[0] || "";
  // Plantão regional (opcional): a linha só existe para quem está na escala e tem algo em aberto.
  const pl = await acessoPlantao(user).catch(() => null);
  const plN = pl ? pl.meu.assinar.length + pl.meu.minhas.length : 0;
  const plTxt = pl ? [pl.meu.assinar.length ? `${pl.meu.assinar.length} para a sua assinatura` : "", pl.meu.minhas.length ? `${pl.meu.minhas.length} em aberto com você` : ""].filter(Boolean).join(" · ") : "";
  const cartoesNovos: CartaoNovo[] = [
    ...(pl?.naEscala && plN ? [{ l: "Plantão", n: String(plN), t: plTxt, href: "/plantao", ln: "Abrir", urg: pl.meu.assinar.length > 0 }] : []),
    ...(anivDia.length ? [{ l: "Aniversário", n: "", t: `${listaAniv} ${anivDia.length === 1 ? "faz" : "fazem"} aniversário hoje`, href: colegasAniv.length ? "/#parabens" : "/#agenda", ln: colegasAniv.length ? "Dar os parabéns" : "Ver na agenda", dest: true }] : []),
    ...(temMaxima ? [{ l: "Máxima urgência", n: String(mx?.itens.length || 0), t: mx?.itens.length ? "em aberto, com prazo em horas" : "nenhuma em aberto", href: "/providencias", ln: "Ver providências", urg: Boolean(mx?.itens.length) }] : []),
    ...(crit ? [{ l: "Críticos agora", n: String(crit.criticas), t: `críticas · ${crit.serias} sérias · Raio-X de ${crit.corte}`, href: "/raio-x", ln: "Ver no Raio-X", urg: crit.criticas > 0 }] : []),
    ...(parados.length ? [{ l: "Parado na fila comum", n: String(parados.length), t: `${parados.length === 1 ? "pedido urgente" : "pedidos urgentes"} sem responsável há mais de 12 horas`, href: "/providencias?v=situacao#sem-responsavel", ln: "Ver o pedido", urg: true }] : []),
    ...(eu.magistrado ? [{ l: "Assinaturas", n: String(nFila || 0), t: urgentes ? `${urgentes} urgentes` : "nenhuma urgente", href: "/assinaturas", ln: "Assinar", urg: urgentes > 0 }] : []),
    { l: "Providências com você", n: String(minhasProv.length), t: mesaUrg ? "há urgente" : "sem urgente", href: "/#comigo", ln: "Abrir", urg: mesaUrg },
    ...(eu.magistrado || eu.chefia ? [{ l: "Para conferir", n: String(nConferir), t: "pedidos de servidores", href: "/providencias?v=pedi", ln: "Conferir" }] : []),
    { l: "Advocacia", n: String(nPrio + nDesp), t: `${nPrio} ${nPrio === 1 ? "prioridade indicada" : "prioridades indicadas"} no mês · ${nDesp} ${nDesp === 1 ? "despacho" : "despachos"} em 7 dias`, href: "/prioridades", ln: "Abrir" },
    { l: "Pauta", n: String(nPauta || 0), t: nPauta ? "audiências hoje" : "pauta livre", href: "/pauta", ln: "Ver pauta" },
    { l: "Preparo", n: String(nConferirPrep), t: rp ? `${rp.alerta || 0} em até 7 dias` : "não carregado agora", href: "/pauta/preparo", ln: "Conferir", urg: Boolean(rp?.alerta) },
  ];

  return (
    <main className="pagina inicio c-inicio rh-inicio">
      <Camadas>
        <InicioNovo
          etq={longDate(hoje)}
          titulo={linhaHoje(nPauta, proxima?.start)}
          sub="A pauta de hoje, o que está parado e o que tem a sua assinatura."
          saudacao={`${saudacao()}, ${nomeCurto || "bem-vindo"}.`}
          cards={cartoesNovos}
          topo={(souAniv || colegasAniv.length > 0) && (
            <div className="nv-parabens" id="parabens">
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
            </div>
          )}
          saude={[rp ? `Preparo: ${rp.alerta} em risco` : "", ultimoMesNum ? `Números: até ${rotuloMes(ultimoMesNum)}` : "", crit ? `Raio-X: rodada de ${crit.corte}` : ""].filter(Boolean)}
        />
        <div className="rh-wrap">
          <Caixa id="mesa-cx" titulo="Minha mesa" altura={540} urgente={mesaUrg}
            resumo={`${minhasProv.length} ${minhasProv.length === 1 ? "providência com você" : "providências com você"}${mesaUrg ? " · há urgente" : ""}`}
            link={{ href: "/providencias", rotulo: "Abrir Providências" }}>
            <MesaConteudo searchParams={searchParams} />
          </Caixa>
          {dias4.length > 0 && (
            <Caixa id="semanas" titulo="Próximas quatro semanas" altura={262}
              resumo={nPauta ? `${nPauta} ${nPauta === 1 ? "audiência" : "audiências"} hoje` : "pauta livre hoje"}
              link={{ href: "/pauta", rotulo: "Abrir a pauta" }}>
              <QuatroSemanas dias={dias4} hoje={hoje} />
            </Caixa>
          )}
        </div>
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl cx-sec" id="hoje" aria-label="A unidade hoje">
          <div className="rh-wrap">
            <Caixa id="hoje-cx" titulo="A unidade hoje" resumo={[nPauta ? plural(nPauta, "audiência hoje", "audiências hoje") : "pauta livre", nFora ? `${nFora} de férias` : "equipe completa", rp?.alerta ? `${rp.alerta} audiências em risco no preparo` : ""].filter(Boolean).join(" · ")} altura={330}>

            <AvisoLeitura />
            <div className="rh-rv"><AbasPaisagem abas={faltou(abasHoje.filter((a) => a.id !== "mesa"), { hoje: !pauta, mesa: mesaFalhou, ferias: !mural || !!mural.faltaFerias, preparo: !preparo })} rotulo="A unidade hoje" inicial="hoje" /></div>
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
          </Caixa>
          </div>
        </section>
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl cx-sec" id="agenda" aria-label="Agenda">
          <div className="rh-wrap">
            <Caixa id="agenda-cx" titulo="Agenda" resumo={comps ? (nComps7 ? plural(nComps7, "compromisso nos próximos 7 dias", "compromissos nos próximos 7 dias") : "nenhum compromisso nos próximos 7 dias") : "Compromissos, feriados e plantões"} altura={560}>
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
          </Caixa>
          </div>
        </section>
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl cx-sec" id="gabinete" aria-label="Gabinete">
          <div className="rh-wrap">
            <Caixa id="gabinete-cx" titulo="Gabinete" resumo={[plural(avisosIni.length, "aviso", "avisos"), semReagir ? `${semReagir} sem a sua reação` : "", fotosQuadro.length ? plural(fotosQuadro.length, "foto", "fotos") : ""].filter(Boolean).join(" · ")} inicial="r" altura={380}>
            <div className="rh-rv"><AbasPaisagem abas={faltou(abasGabinete, { avisos: !mural, equipe: !mural || !!mural.faltaFerias })} rotulo="Gabinete" inicial="avisos" /></div>
          </Caixa>
          </div>
        </section>
        <div className="folga" aria-hidden="true" />

        <section className="cam rh-bl cx-sec" id="noticias" aria-label="Notícias dos tribunais">
          <div className="rh-wrap">
            <Caixa id="noticias-cx" titulo="Notícias dos tribunais" resumo="TJMG, STJ e STF" inicial="r" altura={300}>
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

          </Caixa>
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

