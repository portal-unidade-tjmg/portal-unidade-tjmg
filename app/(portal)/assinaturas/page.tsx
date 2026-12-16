import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import Link from "next/link";
import { corDe, getAssinados, getFila, limpaUrgencia, type Assinado, type Pedido } from "@/lib/dados";
import { seguro } from "@/lib/seguro";
import { ymd } from "@/lib/datas";
import { ehMagistrado } from "@/lib/papel";
import { IconeCaneta } from "@/components/icones";
import { Vazio } from "@/components/Vazio";
import { FilaAssinaturas } from "@/components/FilaAssinaturas";
import { aguardando, listarConferencia, rotuloAto, rotuloSistema } from "@/lib/conferencia";
import "./fila.css";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { CabPagina } from "@/components/CabPagina";
import { PeAba } from "@/components/Paisagem";

export const metadata: Metadata = { title: "Assinaturas" };

export default async function Assinaturas() {
  const u = await requireUser();
  const [fila, confs, souJuiz] = await Promise.all([seguro(getFila()), listarConferencia(), ehMagistrado(u)]);
  const assinados = souJuiz ? await seguro(getAssinados(7)) : null;
  const emConfLista = aguardando(confs);
  const emConf = emConfLista.length;
  // prévia para o juiz do que ainda está com a Chefe de Secretaria (mesmo desenho da fila, sem o botão)
  const previa: Pedido[] = emConfLista
    .map((p) => {
      const { cor, prioridade } = corDe(p.urgencia);
      return { recebido: p.recebido, urgencia: limpaUrgencia(p.urgencia), cor, prioridade, sistema: rotuloSistema(p), processo: p.processo, ato: rotuloAto(p), servidor: p.nome, obs: p.obs };
    })
    .sort((a, b) => a.prioridade - b.prioridade);
  const pedidos = fila?.pedidos || [];
  const grupo = (id: string, titulo: string, prioridade: number, vazio: string, alerta = ""): AbaPaisagem => {
    const l = pedidos.filter((p) => p.prioridade === prioridade);
    return { id, titulo, n: l.length, resumo: l[0] ? `${l[0].ato}, pedido por ${l[0].servidor.split(" ")[0]}` : vazio, alerta: l.length && alerta ? alerta : undefined, conteudo: <FilaAssinaturas pedidos={l} comBotao={souJuiz} /> };
  };
  const hoje = ymd();
  const deHoje = (assinados || []).filter((a) => a.dia === hoje).length;
  const abas: AbaPaisagem[] = [
    grupo("preso", "Réu preso e alvará", 1, "Nenhum.", "Assinar primeiro"),
    grupo("liminar", "Liminar e tutela", 2, "Nenhuma."),
    grupo("prazo", "Prazo vence hoje", 3, "Nenhum."),
    grupo("audiencia", "Audiência próxima", 4, "Nenhuma."),
    grupo("normal", "Sem urgência", 5, "Nenhum pedido."),
    { id: "conferencia", titulo: "Em conferência", n: emConf, resumo: emConf ? "Com a chefia; depois entram na fila" : "Nada com a chefia.", conteudo: souJuiz ? <FilaAssinaturas pedidos={previa} /> : <PeAba>Entram na fila assim que forem conferidos.</PeAba> },
    ...(souJuiz ? [{ id: "assinadas", titulo: "Assinadas por você", n: assinados?.length || 0, resumo: `${deHoje ? `${deHoje} hoje` : "Nada hoje"}, nos últimos 7 dias`, conteudo: <div className="ap-c"><AssinadasPorVoce lista={assinados} /></div> }] : []),
  ];
  return (
    <main className="pagina">
      <CabPagina titulo="Assinaturas" sub={!fila ? "A fila não pôde ser lida agora." : pedidos.length ? `${pedidos.length} ${pedidos.length === 1 ? "pedido espera" : "pedidos esperam"} a assinatura do juiz, na ordem de prioridade.` : "Tudo assinado."}>
        <Link href="/assinaturas/pedir" className="btn btn-principal"><IconeCaneta size={17} /> Pedir assinatura</Link>
      </CabPagina>
      {!fila && <Vazio tom="erro">Não foi possível ler a fila agora. Tente de novo em alguns minutos.</Vazio>}
      {fila && <AbasPaisagem abas={abas} rotulo="Fila de assinaturas" />}
    </main>
  );
}

/** Janela "Assinadas por você" (14/12/2026): o que o juiz tirou da fila nos últimos 7 dias, por dia. */
function AssinadasPorVoce({ lista }: { lista: Assinado[] | null }) {
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const ontem = new Date(Date.now() - 86400000).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const nomeDia = (d: string) =>
    d === hoje ? "Hoje" : d === ontem ? "Ontem" : new Date(`${d}T12:00:00-03:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
  const dias = [...new Set((lista || []).map((a) => a.dia))];
  return (
    <div className="ass-janela">
      {!lista && <Vazio tom="erro">Não foi possível ler as assinadas agora.</Vazio>}
      {lista && !lista.length && <Vazio>Nada assinado nos últimos 7 dias.</Vazio>}
      {dias.map((d, k) => {
        const doDia = lista!.filter((a) => a.dia === d);
        return (
          <details key={d} className="ass-dia" open={k === 0}>
            <summary><b>{nomeDia(d)}</b><span>{doDia.length} assinatura{doDia.length === 1 ? "" : "s"}</span></summary>
            <ul>
              {doDia.map((a, i) => (
                <li key={i}>
                  <span className="ass-h tn">{a.hora}</span>
                  <span className="ass-ato"><b>{a.ato || "Ato"}</b>{a.urgencia && !/^normal$/i.test(a.urgencia) && <em>{a.urgencia}</em>}</span>
                  <span className="ass-proc tn">{a.processo}</span>
                  <span className="ass-sis">{a.sistema}</span>
                  <span className="ass-quem">{a.servidor}</span>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
