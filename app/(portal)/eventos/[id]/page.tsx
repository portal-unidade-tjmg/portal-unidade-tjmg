import type { Metadata } from "next";
import Link from "next/link";
import "../../mesa/mesa.css";
import { requireUser } from "@/lib/user";
import { ehAssessorDoJuiz, perfil } from "@/lib/papel";
import { getFichas, setoresDe, setoresProvidencia } from "@/lib/pessoas";
import { nomesEquipe, nomesJuizes } from "@/lib/tarefas";
import { aberta, comServidor, getProvidencias, ordenarProv, type Providencia } from "@/lib/providencias";
import { getComandos, getEventos, participaDoEvento, quandoEvento } from "@/lib/eventos";
import { feitos, contaveis, getAudienciasPreparo, SITUACOES } from "@/lib/preparo";
import { hm, longDate, ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { apresentarProcesso, nomeCurto } from "@/lib/texto";
import { distribuicao, prazos, primeira } from "@/lib/resumoAbas";
import { Vazio } from "@/components/Vazio";
import { LinhaProv } from "@/components/LinhaProv";
import { FormProvidencia } from "@/components/Providencias";
import { EncerrarEvento, EquipeEvento, PedirAcompanhar } from "@/components/Eventos";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { CabPagina } from "@/components/CabPagina";
import { LinhaAba, PeAba } from "@/components/Paisagem";
import { IconeRelogio } from "@/components/icones";
import { AtualizarSozinha } from "@/components/mesa/AtualizarSozinha";

export const metadata: Metadata = { title: "Evento" };
export const dynamic = "force-dynamic";

const VERBO: Record<string, string> = { pendente: "pediu", andamento: "começou", aguardando: "deixou aguardando terceiro", cumprida: "cumpriu", ajuste: "reabriu", finalizada: "finalizou", cancelada: "cancelou", editada: "editou", assumida: "assumiu", "comentário": "comentou em", devolvida: "devolveu ao setor", "atribuída": "atribuiu", apoio: "incluiu apoio em" };
const iso = (s: string) => s.replace(/^(\d{2})\/(\d{2})\/(\d{4})(.*)$/, "$3-$2-$1$4");
const digitos = (s: string) => s.replace(/\D/g, "");

/** Tela do grande evento (16/12/2026): data, andamento, equipe, audiência ligada ao processo e tudo o que foi pedido para ele. */
export default async function PaginaEvento({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const { id } = await params;
  const [eu, eventos, provs, fichas, setoresMeus] = await Promise.all([perfil(u), seguro(getEventos()), seguro(getProvidencias()), seguro(getFichas()), setoresDe(u.email)]);
  const ev = (eventos || []).find((e) => e.id === id);
  if (!eventos) {
    return <main className="pagina"><CabPagina titulo="Evento" sub="" /><Vazio tom="erro">Não foi possível ler o evento agora. Tente de novo em um minuto.</Vazio></main>;
  }
  if (!ev) {
    return <main className="pagina"><CabPagina titulo="Evento" sub="" /><Vazio>Este evento não foi encontrado. <Link href="/providencias">Voltar para Providências</Link></Vazio></main>;
  }
  const hoje = ymd();
  const minha = (fichas || []).find((f) => f.email.trim().toLowerCase() === u.email.toLowerCase());
  const chefeContadoria = /chefe de contadoria/i.test(`${minha?.cargo || ""} ${minha?.perfil || ""}`);
  const ve = eu.magistrado || eu.visitante || eu.chefia || chefeContadoria || participaDoEvento(ev, eu.nome) || (await ehAssessorDoJuiz(u));
  if (!ve) {
    return <main className="pagina"><CabPagina titulo={ev.nome} sub="Só a equipe do evento, as chefias e o juiz veem esta tela." /><p><PedirAcompanhar id={ev.id} nome={ev.nome} /></p></main>;
  }
  const gerencia = eu.magistrado || (!eu.visitante && (eu.chefia || ev.criadoPor === eu.nome));
  const encerrado = ev.situacao === "encerrada";
  const meusSetores = eu.magistrado ? [...new Set([...setoresMeus, "Juiz"])] : setoresMeus;
  const [equipe, setores, juizes, comandos, preparo] = await Promise.all([nomesEquipe(), setoresProvidencia(), nomesJuizes(), getComandos(), ev.processo ? seguro(getAudienciasPreparo()) : Promise.resolve(null)]);

  const todas = ordenarProv((provs || []).filter((p) => p.eventoId === ev.id));
  const validas = todas.filter((p) => p.situacao !== "cancelada");
  const faltam = validas.filter(comServidor);
  const conferir = validas.filter((p) => p.situacao === "cumprida");
  const feitas = todas.filter((p) => !aberta(p));
  const semResp = faltam.filter((p) => p.setorDestino && !p.responsavel);
  const comigo = faltam.filter((p) => p.para === eu.nome || p.responsavel === eu.nome);
  const doComigo = new Set([...semResp, ...comigo]);
  const demais = faltam.filter((p) => !doComigo.has(p));
  const nFeitas = validas.length - faltam.length;
  const pct = validas.length ? Math.round((nFeitas / validas.length) * 100) : 0;
  const passou = Boolean(ev.data && ev.data < hoje);
  const depois = ev.data ? faltam.filter((p) => p.prazo && p.prazo > ev.data).length : 0;
  const semPrazo = faltam.filter((p) => !p.prazo).length;
  const proc = digitos(ev.processo);
  const aud = proc ? preparo?.lista.find((x) => x.aud.proc && digitos(x.aud.proc) === proc) : undefined;
  const hist = todas
    .flatMap((p) => p.historico.map((h) => ({ ...h, oque: p.comando || p.descricao })))
    .sort((a, b) => iso(b.em).localeCompare(iso(a.em)));
  const linhas = (l: Providencia[]) => l.map((p) => (
    <LinhaProv key={p.id} p={p} hoje={hoje} mostrarEvento={false} euNome={eu.nome} magistrado={eu.magistrado} equipe={equipe}
      podeMover={!eu.visitante && aberta(p) && (eu.magistrado || [p.para, p.responsavel, p.por].includes(eu.nome))}
      podeAssumir={!eu.visitante && comServidor(p) && Boolean(p.setorDestino) && !p.responsavel && meusSetores.includes(p.setorDestino)} />
  ));

  const abas: AbaPaisagem[] = [
    ...(comigo.length ? [{ id: "comigo", titulo: "Com você", n: comigo.length, resumo: primeira(comigo, eu.nome), alerta: prazos(comigo, hoje), conteudo: linhas(comigo) }] : []),
    { id: "sem-responsavel", titulo: "Sem responsável", n: semResp.length, resumo: semResp.length ? `Na fila: ${distribuicao(semResp)}` : "Todas têm responsável.", alerta: prazos(semResp, hoje), conteudo: linhas(semResp) },
    { id: "equipe-faz", titulo: comigo.length ? "Com os colegas" : "Com a equipe", n: demais.length, resumo: demais.length ? `Com ${distribuicao(demais)}` : "Nada pendente com a equipe.", alerta: prazos(demais, hoje), conteudo: linhas(demais) },
    { id: "conferir", titulo: "Para conferir", n: conferir.length, resumo: conferir.length ? `Cumpridas por ${distribuicao(conferir)}` : "Nada aguardando conferência.", conteudo: linhas(conferir) },
    { id: "feitas", titulo: "Concluídas", n: feitas.length, resumo: feitas.length ? "Finalizadas e canceladas" : "Nenhuma ainda.", conteudo: linhas(feitas) },
    ...(aud ? [{
      id: "audiencia", titulo: "Audiência", valor: hm(aud.aud.start), resumo: `${longDate(aud.dia).replace(/^[^,]+, /, "")} · preparo: ${SITUACOES[aud.prep.situacao].toLowerCase()}`, alerta: aud.alerta ? "Preparo exige atenção" : undefined,
      conteudo: <><LinhaAba t={aud.aud.title} d={apresentarProcesso(ev.processo)} v={`${longDate(aud.dia).replace(/^[^,]+, /, "")}, ${hm(aud.aud.start)}`} /><LinhaAba t="Conferência do preparo" d={aud.prep.responsavel ? `Com ${aud.prep.responsavel}` : "Sem responsável"} v={aud.prep.check ? `${feitos(aud.prep.check)} de ${contaveis(aud.prep.check).length} itens` : undefined} />{aud.marcosAgora.map((m) => <LinhaAba key={m.d} t={m.alerta} d={m.atraso ? "Atrasado" : "Vence hoje"} forte v={`D−${m.d}`} />)}<PeAba><Link href="/pauta/preparo">Abrir o preparo</Link></PeAba></>,
    }] : []),
    { id: "equipe", titulo: "Equipe", n: ev.equipe.length, sempre: true, resumo: ev.equipe.length ? ev.equipe.slice(0, 4).map((n) => n.split(" ")[0]).join(", ") + (ev.equipe.length > 4 ? ` e mais ${ev.equipe.length - 4}` : "") : "Ninguém ainda.", alerta: gerencia && ev.pedidos.length ? `${ev.pedidos.length} pediu para acompanhar` : undefined, conteudo: <div className="ap-c"><EquipeEvento id={ev.id} criadoPor={ev.criadoPor} equipe={ev.equipe} pedidos={ev.pedidos} gerencia={gerencia && !encerrado} nomes={equipe} /></div> },
    { id: "historico", titulo: "Histórico", valor: <IconeRelogio size={36} />, resumo: hist[0] ? `Última movimentação em ${hist[0].em.slice(0, 5)}` : "Sem movimentação.", conteudo: <>{hist.slice(0, 40).map((h, i) => <LinhaAba key={i} t={`${nomeCurto(h.por) || "Alguém"} ${VERBO[h.situacao] || h.situacao} “${h.oque.slice(0, 80)}${h.oque.length > 80 ? "…" : ""}”`} d={h.nota && h.nota !== "Pedido criado" ? h.nota.slice(0, 140) : undefined} v={h.em.slice(0, 16)} />)}</> },
  ];

  return (
    <main className="pagina">
      <AtualizarSozinha />
      <Link href="/providencias" className="ev-volta">Providências</Link>
      <CabPagina titulo={ev.nome} sub={[ev.data ? longDate(ev.data) : "Sem data marcada", ev.processo && apresentarProcesso(ev.processo), `criado por ${nomeCurto(ev.criadoPor)}`].filter(Boolean).join(" · ")}>
        {encerrado ? <span className="ev-ok">Evento encerrado</span> : gerencia && <EncerrarEvento id={ev.id} nome={ev.nome} faltam={faltam.length} destaque={passou || (validas.length > 0 && !faltam.length)} />}
      </CabPagina>
      <div className="mesa-main pag-abas">
        <dl className="ev-dados">
          <div><dt>Quando</dt><dd className={passou && !encerrado ? "passou" : ""}>{encerrado ? "encerrado" : quandoEvento(ev.data, hoje)}</dd></div>
          <div className="largo"><dt>Andamento</dt><dd>{validas.length ? `${nFeitas} de ${validas.length} feitas` : "nada pedido ainda"}<i aria-hidden="true"><i style={{ width: `${pct}%` }} /></i></dd></div>
          <div><dt>Sem prazo</dt><dd>{semPrazo || "nenhuma"}</dd></div>
          {ev.data && <div><dt>Prazo depois do evento</dt><dd className={depois ? "passou" : ""}>{depois || "nenhuma"}</dd></div>}
        </dl>
        {!encerrado && !eu.visitante && (
          <details className="comp-novo">
            <summary className="btn btn-principal">Pedir providência para este evento</summary>
            <FormProvidencia equipe={equipe} setores={setores} juizes={juizes} comandos={comandos} eventos={[{ id: ev.id, nome: ev.nome }]} eventoFixo={ev.id} />
          </details>
        )}
        {!provs && <Vazio tom="erro">Não foi possível ler as providências agora.</Vazio>}
        <AbasPaisagem abas={abas} rotulo={`Partes do evento ${ev.nome}`} />
      </div>
    </main>
  );
}
