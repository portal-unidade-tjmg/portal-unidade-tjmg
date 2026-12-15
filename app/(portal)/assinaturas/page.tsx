import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import Link from "next/link";
import { getAssinados, getFila, type Assinado } from "@/lib/dados";
import { seguro } from "@/lib/seguro";
import { ehMagistrado } from "@/lib/papel";
import { IconeCaneta } from "@/components/icones";
import { Vazio } from "@/components/Vazio";
import { FilaAssinaturas } from "@/components/FilaAssinaturas";
import { aguardando, listarConferencia } from "@/lib/conferencia";
import "./fila.css";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Assinaturas" };

export default async function Assinaturas() {
  const u = await requireUser();
  const [fila, confs, souJuiz] = await Promise.all([seguro(getFila()), listarConferencia(), ehMagistrado(u)]);
  const assinados = souJuiz ? await seguro(getAssinados(7)) : null;
  const emConf = aguardando(confs).length;
  return (
    <main className="pagina">
      <div className="cabeca">
        <div>
          <TituloPagina etq="Assinaturas" a="Fila" b="de assinaturas." />
          <p className="sub">Pedidos ainda não assinados, na ordem de prioridade. Quando o juiz assina, o pedido sai desta lista.</p>
        </div>
        <Link href="/assinaturas/pedir" className="btn btn-urgente">
          <IconeCaneta size={17} />
          Pedir assinatura
        </Link>
      </div>
      {emConf > 0 && (
        <p className="conf-faixa">
          <b>{emConf === 1 ? "1 pedido em conferência" : `${emConf} pedidos em conferência`}</b> com a Chefe de Secretaria. Entram nesta fila assim que forem conferidos.
        </p>
      )}
      <section aria-labelledby="fila-t">
        <h2 id="fila-t" className="sec">Pedidos pendentes</h2>
        {!fila && <Vazio tom="erro">Não foi possível ler a fila agora. Tente de novo em alguns minutos.</Vazio>}
        {fila?.pedidos.length === 0 && <Vazio tom="ok">Nenhum pedido pendente. Tudo assinado.</Vazio>}
        {fila && fila.pedidos.length > 0 && <FilaAssinaturas pedidos={fila.pedidos} comBotao={souJuiz} />}
      </section>
      {souJuiz && <AssinadasPorVoce lista={assinados} />}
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
  const deHoje = (lista || []).filter((a) => a.dia === hoje).length;
  return (
    <section aria-labelledby="ass-t" className="ass-janela">
      <h2 id="ass-t" className="sec">
        Assinadas por você <small>{deHoje ? `${deHoje} hoje` : "nada hoje"} · últimos 7 dias</small>
      </h2>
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
    </section>
  );
}
