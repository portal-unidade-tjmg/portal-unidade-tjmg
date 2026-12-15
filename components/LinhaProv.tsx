import { ProvidenciaItem, type ProvView } from "./Providencias";
import { apresentarTexto } from "@/lib/texto";
import { jaEncaminhada, vaiParaAssinatura } from "@/lib/assinatura-prov";

/**
 * Providência "fechadinha" (Providências 3.0): uma linha com comando, processo,
 * evento, de quem → para quem, prazo e situação — abre num clique, como os avisos.
 * Dentro, o cartão completo (conversa e botões) é o ProvidenciaItem de sempre.
 */

const SIT_CURTA: Record<string, string> = {
  pendente: "na fila",
  andamento: "em andamento",
  aguardando: "aguardando terceiro",
  cumprida: "cumprida · conferir",
  ajuste: "reaberta",
  finalizada: "✓ finalizada",
  cancelada: "cancelada",
};
const TOM: Record<string, string> = { pendente: "amarelo", andamento: "verde", aguardando: "amarelo", cumprida: "verde", ajuste: "terra", finalizada: "verde", cancelada: "cinza" };
const br = (ymd: string) => (ymd ? `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}` : "");
const primeiro = (n: string) => n.split(" ").slice(0, 2).join(" ");

export function LinhaProv({ p, hoje, eventoNome = "", mostrarEvento = true, abrir = false, euNome = "", podeMover = false, magistrado = false, podeAssumir = false, equipe = [] }: {
  p: ProvView; hoje: string; eventoNome?: string; mostrarEvento?: boolean; abrir?: boolean;
  euNome?: string; podeMover?: boolean; magistrado?: boolean; podeAssumir?: boolean; equipe?: string[];
}) {
  const comServidor = p.situacao === "pendente" || p.situacao === "andamento" || p.situacao === "aguardando" || p.situacao === "ajuste";
  const urgente = p.urgente && comServidor;
  const vencida = comServidor && p.prazo && p.prazo < hoje;
  const descA = apresentarTexto(p.descricao);
  const titulo = p.comando || (descA.length > 70 ? descA.slice(0, 67) + "…" : descA);
  const destino = p.para ? primeiro(p.para) : p.setorDestino;
  return (
    <details className={`pv-linha ${urgente ? "urgente" : ""}`} open={abrir || undefined}>
      <summary>
        <span className="pv-urg" aria-hidden>{urgente ? "!" : ""}</span>
        <span className="pv-tit">
          <b>{titulo}</b>
          {p.comando && descA && <span className="pv-det"> · {descA.length > 60 ? descA.slice(0, 57) + "…" : descA}</span>}
          {p.processo && <span className="pv-det"> · {p.processo}</span>}
          {p.sistema && <span className="pv-sis">{p.sistema}</span>}
          {p.apoios.length > 0 && <span className="pv-apoio" title={"Apoio: " + p.apoios.join(" · ")}>{p.apoios.includes(euNome) ? "você em apoio" : `+${p.apoios.length} apoio${p.apoios.length > 1 ? "s" : ""}`}</span>}
          {mostrarEvento && eventoNome && <span className="pv-ev">{eventoNome}</span>}
        </span>
        <span className="pv-quem"><b>{p.por === euNome ? "você" : primeiro(p.por)}</b> → {destino === euNome || p.para === euNome ? "você" : destino}{p.setorDestino && p.responsavel ? ` · com ${primeiro(p.responsavel)}` : ""}</span>
        {p.prazo && comServidor && <span className={`pv-prazo ${vencida || p.prazo <= hoje ? "vence" : ""}`}>{vencida ? "venceu " : ""}{br(p.prazo)}</span>}
        <span className={`pv-sit ${TOM[p.situacao]}`}>{p.situacao === "cumprida" && vaiParaAssinatura(p) && jaEncaminhada(p) ? "enviada p/ assinatura" : SIT_CURTA[p.situacao] || p.situacao}</span>
        <span className="pv-seta" aria-hidden>▸</span>
      </summary>
      <div className="pv-aberta">
        <ProvidenciaItem p={p} hoje={hoje} podeMover={podeMover} magistrado={magistrado} euNome={euNome} podeAssumir={podeAssumir} equipe={equipe} conversa mostrarPara={false} />
      </div>
    </details>
  );
}
