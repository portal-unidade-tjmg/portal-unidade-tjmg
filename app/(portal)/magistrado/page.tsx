import { faltou } from "@/lib/resumoAbas";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { ehAdmin, perfil } from "@/lib/papel";
import { deHoje, getAniversariantes, getParabens } from "@/lib/aniversarios";
import { getFila } from "@/lib/dados";
import { getAvisos, visiveis } from "@/lib/avisos";
import { getCompromissos, proximos } from "@/lib/compromissos";
import { ymd } from "@/lib/datas";
import { aberta, getProvidencias } from "@/lib/providencias";
import { nomesEquipe } from "@/lib/tarefas";
import { FormProvidencia } from "@/components/Providencias";
import { CatalogoComandos } from "@/components/CatalogoComandos";
import { eventoAtivo, getComandos, getEventos } from "@/lib/eventos";
import { diasSemPresencial, listarDespachos, type DespachoMarcado } from "@/lib/despachos";
import { demoMode } from "@/lib/config";
import { CancelarDespacho } from "@/components/CancelarDespacho";
import { cancelarDespachoJuiz, incluirSemPresencial, removerSemPresencial } from "./acao";
import { getReacoes, EMOJIS } from "@/lib/reacoes";
import { seguro } from "@/lib/seguro";
import { getFotos } from "@/lib/fotos";
import { DecisaoFoto } from "@/components/Fotos";
import { getAudienciasPreparo, resumoPreparo, SITUACOES as SIT_PREP } from "@/lib/preparo";
import { hm, ddmm } from "@/lib/datas";
import { Vazio } from "@/components/Vazio";
import { FilaAssinaturas } from "@/components/FilaAssinaturas";
import { AvisoItem, FormAviso, type AvisoView } from "@/components/Avisos";
import { CompromissoItem, FormCompromisso, type CompView } from "@/components/Compromissos";
import "../assinaturas/fila.css";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { CabPagina } from "@/components/CabPagina";
import { LinhaAba, PeAba } from "@/components/Paisagem";

export const metadata: Metadata = { title: "Magistrado" };

export default async function Magistrado() {
  const u = await requireUser();
  const eu = await perfil(u);
  if (!eu.magistrado) {
    return (
      <main className="pagina">
        <CabPagina titulo="Área do magistrado" sub="" />
        <Vazio>Esta área é só do juiz.</Vazio>
      </main>
    );
  }
  const hoje = ymd();
  const [fila, avisos, comps, provs, equipe] = await Promise.all([seguro(getFila(0)), seguro(getAvisos()), seguro(getCompromissos()), seguro(getProvidencias()), nomesEquipe()]);
  const provAbertas = (provs || []).filter(aberta);
  const preparo = await seguro(getAudienciasPreparo());
  const fotosPend = ((await seguro(getFotos())) || []).filter((f) => f.situacao === "pendente");
  const rp = preparo ? resumoPreparo(preparo.lista) : null;
  const prepVer = (preparo?.lista || []).filter((x) => x.prep.situacao !== "pronta").slice(0, 8);
  const despachos: DespachoMarcado[] | null = demoMode
    ? [{ id: "d1", titulo: "Despacho – Dra. Fulana de Tal (OAB 123.456)", inicio: new Date(Date.now() + 2 * 86400000).toISOString(), fim: "", email: "", processo: "5000123-45.2026.8.13.0000", descricao: "" }]
    : await listarDespachos();
  const semPresencial = (await diasSemPresencial()).filter((d) => d.data >= hoje);
  const diaLongo = (d: string) =>
    new Date(d + "T12:00:00Z").toLocaleDateString("pt-BR", { timeZone: "UTC", weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
  const quando = (iso: string) =>
    new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const provConferir = provAbertas.filter((p) => p.situacao === "cumprida").length;
  const pendentes = (avisos || []).filter((a) => a.situacao === "pendente");
  const noPainel = visiveis(avisos || [], hoje);
  const abertos = comps ? proximos(comps) : [];
  const reacoes = await getReacoes().catch(() => []);
  const comandos = await getComandos().catch(() => []);
  const eventosTodos = (await seguro(getEventos())) || [];
  const eventosForm = eventosTodos.filter((e) => eventoAtivo(e, hoje)).map((e) => ({ id: e.id, nome: e.nome }));
  const admin = ehAdmin(u);
  const anivHoje = admin ? deHoje((await seguro(getAniversariantes())) || [], hoje) : [];
  const parabPend = admin && anivHoje.length ? (await getParabens().catch(() => [])).filter((p) => p.data === hoje && p.situacao === "pendente").length : 0;
  const alcance = (id: string) => {
    const l = reacoes.filter((r) => r.aviso === id);
    if (!l.length) return "Ninguém reagiu ainda.";
    const pessoas = new Set(l.map((r) => r.email)).size;
    const partes = (Object.keys(EMOJIS) as (keyof typeof EMOJIS)[])
      .map((k) => { const q = l.filter((r) => r.emoji === k); return q.length ? `${EMOJIS[k]} ${q.map((r) => r.nome.split(" ")[0]).join(", ")}` : ""; })
      .filter(Boolean);
    return `Alcance: ${pessoas} ${pessoas === 1 ? "pessoa" : "pessoas"} · ${partes.join(" · ")}`;
  };
  const av = ({ email: _e, ...a }: NonNullable<typeof avisos>[number]): AvisoView => ({ ...a, alcance: a.situacao === "publicado" ? alcance(a.id) : undefined });
  const cv = ({ email: _e, ...c }: NonNullable<typeof comps>[number]): CompView => c;

  const pedidos = fila?.pedidos || [];
  const urg = pedidos.filter((p) => p.cor === "urgente").length;
  const abas: AbaPaisagem[] = [
    { id: "assin", titulo: "Pedidos de assinatura", n: pedidos.length, sempre: !fila, resumo: !fila ? "A fila não pôde ser lida agora." : pedidos[0] ? `Primeiro: ${pedidos[0].ato.toLowerCase()}, pedido por ${pedidos[0].servidor.split(" ")[0]}` : "Tudo assinado.", alerta: urg ? `${urg} urgente${urg === 1 ? "" : "s"}` : undefined, conteudo: <FilaAssinaturas pedidos={pedidos} comBotao /> },
    { id: "valid", titulo: "Avisos", n: pendentes.length, sempre: true, resumo: pendentes[0] ? `Para validar: ${pendentes[0].titulo}` : `Nenhum para validar · ${noPainel.length} no painel`, alerta: pendentes.length ? "Esperam a sua validação" : undefined, conteudo: <div className="ap-c">
        {pendentes.length === 0 && <Vazio tom="ok">Nenhum aviso aguardando.</Vazio>}
        {pendentes.map((a) => <AvisoItem key={a.id} a={av(a)} magistrado podeEditar podeTirar publicaDireto />)}

        <h3 className="sub-sec">No painel agora</h3>
        {noPainel.length === 0 && <Vazio>Nenhum aviso publicado.</Vazio>}
        {noPainel.map((a) => <AvisoItem key={a.id} a={av(a)} magistrado podeEditar podeTirar publicaDireto />)}

        <details className="comp-novo">
          <summary className="btn btn-linha">Novo aviso</summary>
          <FormAviso publicaDireto magistrado />
        </details>
    </div> },
    { id: "desp", titulo: "Despachos da advocacia", n: despachos?.length || 0, sempre: !despachos, resumo: !despachos ? "A agenda não pôde ser lida agora." : despachos[0] ? `Próximo: ${quando(despachos[0].inicio)}` : "Nenhum marcado.", conteudo: <div className="ap-c">
        <p className="sub">Ao cancelar, o horário é liberado, sai da Pauta e o advogado recebe um e-mail. A equipe também pode <Link href="/despachos/agendar">agendar em nome de um advogado</Link>.</p>
        {!despachos && <Vazio tom="erro">Não foi possível consultar a agenda de despachos agora.</Vazio>}
        {despachos?.length === 0 && <Vazio tom="ok">Nenhum despacho marcado.</Vazio>}
        {despachos && despachos.length > 0 && (
          <div className="tabela-rolar">
            <table className="tabela">
              <thead>
                <tr><th scope="col">Quando</th><th scope="col">Advogado(a)</th><th scope="col">Processo</th><th scope="col"><span className="sr-only">Ação</span></th></tr>
              </thead>
              <tbody>
                {despachos.map((d) => (
                  <tr key={d.id}>
                    <td className="tn" style={{ whiteSpace: "nowrap" }}>{quando(d.inicio)}</td>
                    <td>{d.titulo.replace(/^Despacho\s*–\s*/, "")}</td>
                    <td>{d.processo ? <span className="proc">{d.processo}</span> : "—"}</td>
                    <td><CancelarDespacho id={d.id} acao={cancelarDespachoJuiz} pedirMotivo rotulo="Cancelar" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div> },
    { id: "sempres", titulo: "Dias com restrição de despacho", n: semPresencial.length, sempre: true, resumo: semPresencial[0] ? `Próximo: ${diaLongo(semPresencial[0].data).replace(/ de \d{4}$|\/\d{4}$/, "")}` : "Nenhum dia marcado.", conteudo: <div className="ap-c">
        <p className="sub">Escolha o alcance: <b>só videoconferência</b> (o presencial sai do ar nesses dias) ou <b>sem atendimento</b> (nem videoconferência — o dia simplesmente não aparece para a advocacia, sem mensagem de indisponibilidade). Para uma semana inteira, preencha o primeiro e o último dia; entram só os dias úteis. Despachos já marcados não são cancelados.</p>
        <form action={incluirSemPresencial} className="sp-form">
          <label className="campo">
            <span className="rot">Dia (ou início da semana)</span>
            <input type="date" name="data" className="ent" required min={hoje} />
          </label>
          <label className="campo">
            <span className="rot">Até <span className="opc">opcional</span></span>
            <input type="date" name="ate" className="ent" min={hoje} />
          </label>
          <label className="campo sp-motivo">
            <span className="rot">Motivo <span className="opc">opcional, só para a equipe</span></span>
            <input name="motivo" className="ent" maxLength={120} placeholder="Ex.: sessão da Turma Recursal" />
          </label>
          <div className="campo">
            <span className="rot">Alcance</span>
            <div className="sp-alcance">
              <label><input type="radio" name="alcance" value="video" defaultChecked /> <span>Só videoconferência</span></label>
              <label><input type="radio" name="alcance" value="nada" /> <span>Sem atendimento (nem videoconferência)</span></label>
            </div>
          </div>
          <button type="submit" className="btn btn-principal">Marcar</button>
        </form>
        {semPresencial.length === 0 ? (
          <Vazio tom="ok">Nenhum dia marcado. A advocacia pode escolher o despacho presencial em qualquer dia livre.</Vazio>
        ) : (
          <ul className="sp-lista">
            {semPresencial.map((d) => (
              <li key={d.data}>
                <span><b>{diaLongo(d.data)}</b> <span className={`etq-c ${d.alcance === "nada" ? "cinza" : "azul"}`}>{d.alcance === "nada" ? "sem atendimento" : "só vídeo"}</span>{d.motivo && <span className="muted"> · {d.motivo}</span>}</span>
                <form action={removerSemPresencial}>
                  <input type="hidden" name="data" value={d.data} />
                  <button type="submit" className="btn btn-linha">Liberar o dia</button>
                </form>
              </li>
            ))}
          </ul>
        )}
    </div> },
    { id: "prep", titulo: "Preparo das audiências", n: rp ? rp.total - rp.prontas : 0, resumo: !rp ? "Não pôde ser lido agora." : rp.total === rp.prontas ? "Todas prontas." : `${rp.prontas} de ${rp.total} prontas`, alerta: rp?.risco ? `${rp.risco} em risco` : rp?.alerta ? `${rp.alerta} em até 7 dias` : undefined, conteudo: <>{prepVer.map((x) => <LinhaAba key={x.aud.id} t={x.aud.title} d={[x.aud.proc, SIT_PREP[x.prep.situacao].toLowerCase(), x.prep.responsavel ? `com ${x.prep.responsavel.split(" ")[0]}` : "sem responsável"].filter(Boolean).join(" · ")} v={`${ddmm(x.dia)}, ${hm(x.aud.start)}`} forte={x.alerta} />)}<PeAba><Link href="/pauta/preparo">Abrir o preparo</Link></PeAba></> },
    { id: "comp", titulo: "Compromissos", n: abertos.length, sempre: true, resumo: abertos[0] ? `${ddmm(abertos[0].data)}${abertos[0].inicio ? ` às ${abertos[0].inicio}` : ""}: ${abertos[0].titulo}` : "Nenhum em aberto.", conteudo: <div className="ap-c">
        {!comps && <Vazio tom="erro">Não foi possível ler os compromissos agora.</Vazio>}
        {comps && abertos.length === 0 && <Vazio tom="ok">Nenhum compromisso em aberto.</Vazio>}
        {abertos.map((c) => <CompromissoItem key={c.id} c={cv(c)} podeEditar hoje={hoje} />)}
        <details className="comp-novo">
          <summary className="btn btn-linha">Novo compromisso ou evento</summary>
          <FormCompromisso />
        </details>
    </div> },
    ...(fotosPend.length ? [{ id: "fotos", titulo: "Fotos para aprovar", n: fotosPend.length, resumo: `Enviadas por ${[...new Set(fotosPend.map((f) => f.por.split(" ")[0]))].slice(0, 3).join(", ")}`, conteudo: <div className="ap-c">
          <div className="foto-grade">
            {fotosPend.map((f) => (
              <figure key={f.id}>
                <img src={f.url} alt={f.legenda || "Foto enviada"} loading="lazy" />
                <figcaption>{f.legenda || <span className="muted">Sem legenda</span>}<span className="muted"> · {f.por.split(" ")[0]}, {f.em}</span></figcaption>
                <DecisaoFoto id={f.id} pendente />
              </figure>
            ))}
          </div>
    </div> }] : []),
    ...(admin ? [{ id: "catalogo", titulo: "Comandos das providências", n: comandos.length, sempre: true, resumo: "A lista que a equipe escolhe ao pedir", conteudo: <div className="ap-c"><p className="sub">Só você mexe aqui; vale na hora.</p><CatalogoComandos comandos={comandos} /></div> }] : []),
    ...(admin ? [{ id: "aniversarios", titulo: "Aniversários", n: anivHoje.length, sempre: true, resumo: anivHoje.length ? `Hoje: ${anivHoje.map((x) => x.nome.split(" ")[0]).join(", ")}` : "Nenhum hoje.", alerta: parabPend ? `${parabPend} ${parabPend === 1 ? "mensagem" : "mensagens"} para aprovar` : undefined, conteudo: <PeAba><Link href="/magistrado/aniversarios">Abrir os aniversários e as mensagens</Link></PeAba> }] : []),
  ];

  return (
    <main className="pagina">
      <CabPagina titulo="Área do magistrado" sub={`Só você vê esta página. A unidade tem ${provAbertas.length} providência${provAbertas.length === 1 ? "" : "s"} em aberto${provConferir ? `, ${provConferir} para conferir` : ""}.`}>
        <Link href="/providencias" className="btn btn-linha">Ver providências</Link>
      </CabPagina>
      <div className="pag-abas">
        <details className="comp-novo">
          <summary className="btn btn-principal">Nova providência</summary>
          <FormProvidencia equipe={equipe} comandos={comandos} eventos={eventosForm} />
        </details>
        <AbasPaisagem abas={faltou(abas, { assin: !fila, valid: !avisos, desp: !despachos, prep: !preparo, comp: !comps })} rotulo="Área do magistrado" />
      </div>
    </main>
  );
}
