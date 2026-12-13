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
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Magistrado" };

export default async function Magistrado() {
  const u = await requireUser();
  const eu = await perfil(u);
  if (!eu.magistrado) {
    return (
      <main className="pagina">
        <TituloPagina etq="Magistrado" a="Área" b="do magistrado." />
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

  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Magistrado" a="Área" b="do magistrado." />
        <p className="sub">Só você vê esta página. Aqui você marca assinaturas, valida avisos e cuida dos compromissos.</p>
      </div>

      <ul className="mag-resumo">
        <li><a href="#assin"><b className="tn">{fila ? fila.pedidos.length : "–"}</b> pedidos de assinatura</a></li>
        <li><a href="#valid" className={pendentes.length ? "alerta" : ""}><b className="tn">{pendentes.length}</b> aviso{pendentes.length === 1 ? "" : "s"} para validar</a></li>
        <li><a href="/providencias" className={provConferir ? "alerta" : ""}><b className="tn">{provAbertas.length}</b> providência{provAbertas.length === 1 ? "" : "s"} em aberto{provConferir ? ` (${provConferir} para conferir)` : ""}</a></li>
        <li><a href="#desp"><b className="tn">{despachos ? despachos.length : "–"}</b> despacho{despachos?.length === 1 ? "" : "s"} com a advocacia</a></li>
        <li><a href="#prep" className={rp && (rp.alerta || rp.risco) ? "alerta" : ""}><b className="tn">{rp ? rp.total - rp.prontas : "–"}</b> audiência{rp && rp.total - rp.prontas === 1 ? "" : "s"} a conferir{rp?.risco ? ` (${rp.risco} em risco)` : ""}</a></li>
        <li><a href="#comp"><b className="tn">{abertos.length}</b> compromisso{abertos.length === 1 ? "" : "s"} em aberto</a></li>
        {admin && (
          <li><Link href="/magistrado/aniversarios" className={parabPend ? "alerta" : ""}><b className="tn">{anivHoje.length}</b> aniversário{anivHoje.length === 1 ? "" : "s"} hoje{parabPend ? ` (${parabPend} mensage${parabPend === 1 ? "m" : "ns"} para aprovar)` : ""}</Link></li>
        )}
      </ul>

      {fotosPend.length > 0 && (
        <section aria-labelledby="fotos">
          <div className="sec-topo">
            <h2 id="fotos" className="sec">Fotos para aprovar ({fotosPend.length})</h2>
            <Link href="/fotos" className="mais-link">Ver o quadro</Link>
          </div>
          <div className="foto-grade">
            {fotosPend.map((f) => (
              <figure key={f.id}>
                <img src={f.url} alt={f.legenda || "Foto enviada"} loading="lazy" />
                <figcaption>{f.legenda || <span className="muted">Sem legenda</span>}<span className="muted"> · {f.por.split(" ")[0]}, {f.em}</span></figcaption>
                <DecisaoFoto id={f.id} pendente />
              </figure>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="prep">
        <div className="sec-topo">
          <h2 id="prep" className="sec">Preparo das audiências (próximos 15 dias)</h2>
          <Link href="/pauta/preparo" className="mais-link">Abrir conferência</Link>
        </div>
        {!preparo && <Vazio tom="erro">Não foi possível ler a pauta agora.</Vazio>}
        {preparo && prepVer.length === 0 && <Vazio tom="ok">Todas as audiências dos próximos 15 dias estão prontas.</Vazio>}
        {prepVer.length > 0 && (
          <ul className="prep-semaforo">
            {prepVer.map((x) => (
              <li key={x.aud.id} className={`s-${x.prep.situacao}${x.alerta ? " alerta" : ""}`}>
                <span className="tn"><b>{ddmm(x.dia)}</b> {hm(x.aud.start)}</span>
                <span>{x.aud.title}{x.aud.proc ? <span className="muted"> · {x.aud.proc}</span> : null}</span>
                <span className="prep-sem-sit">{SIT_PREP[x.prep.situacao]}{x.prep.responsavel ? ` · ${x.prep.responsavel.split(" ")[0]}` : " · sem responsável"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="prov">
        <div className="sec-topo">
          <h2 id="prov" className="sec">Providências</h2>
          <Link href="/providencias" className="mais-link">Acompanhar providências</Link>
        </div>
        <details className="comp-novo">
          <summary className="btn btn-principal">Nova providência</summary>
          <FormProvidencia equipe={equipe} comandos={comandos} eventos={eventosForm} />
        </details>
      </section>

      {admin && (
        <section aria-labelledby="catalogo">
          <h2 id="catalogo" className="sec">Catálogo de comandos das providências</h2>
          <p className="sub">A lista que a equipe escolhe ao pedir uma providência. Só você mexe aqui; vale na hora, sem publicar nada.</p>
          <CatalogoComandos comandos={comandos} />
        </section>
      )}

      <section aria-labelledby="assin">
        <h2 id="assin" className="sec">Pedidos de assinatura</h2>
        <p className="sub">Ao marcar como assinado, o pedido sai da fila e vai para a aba Assinados da planilha.</p>
        {!fila && <Vazio tom="erro">Não foi possível ler a fila agora.</Vazio>}
        {fila?.pedidos.length === 0 && <Vazio tom="ok">Nenhum pedido pendente.</Vazio>}
        {fila && fila.pedidos.length > 0 && <FilaAssinaturas pedidos={fila.pedidos} comBotao />}
      </section>

      <section aria-labelledby="desp">
        <h2 id="desp" className="sec">Despachos marcados pela advocacia</h2>
        <p className="sub">
          Ao cancelar, o horário é liberado, sai da Pauta e o advogado recebe um e-mail avisando, com o motivo se você escrever.
          A equipe também pode <Link href="/despachos/agendar">agendar um despacho em nome de um advogado</Link> — ele recebe a confirmação por e-mail.
        </p>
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
      </section>

      <section aria-labelledby="sempres">
        <h2 id="sempres" className="sec">Dias com restrição de despacho</h2>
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
      </section>

      <section aria-labelledby="valid">
        <h2 id="valid" className="sec">Avisos para validar</h2>
        {pendentes.length === 0 && <Vazio tom="ok">Nenhum aviso aguardando.</Vazio>}
        {pendentes.map((a) => <AvisoItem key={a.id} a={av(a)} magistrado podeEditar podeTirar publicaDireto />)}

        <h3 className="sub-sec">No painel agora</h3>
        {noPainel.length === 0 && <Vazio>Nenhum aviso publicado.</Vazio>}
        {noPainel.map((a) => <AvisoItem key={a.id} a={av(a)} magistrado podeEditar podeTirar publicaDireto />)}

        <details className="comp-novo">
          <summary className="btn btn-linha">Novo aviso</summary>
          <FormAviso publicaDireto magistrado />
        </details>
      </section>

      <section aria-labelledby="comp">
        <div className="sec-topo">
          <h2 id="comp" className="sec">Compromissos e eventos</h2>
          <Link href="/compromissos" className="mais-link">Ver cumpridos e cancelados</Link>
        </div>
        {!comps && <Vazio tom="erro">Não foi possível ler os compromissos agora.</Vazio>}
        {comps && abertos.length === 0 && <Vazio tom="ok">Nenhum compromisso em aberto.</Vazio>}
        {abertos.map((c) => <CompromissoItem key={c.id} c={cv(c)} podeEditar hoje={hoje} />)}
        <details className="comp-novo">
          <summary className="btn btn-linha">Novo compromisso ou evento</summary>
          <FormCompromisso />
        </details>
      </section>
    </main>
  );
}
