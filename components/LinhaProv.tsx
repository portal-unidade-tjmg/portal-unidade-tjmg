import { ProvidenciaItem, type ProvView } from "./Providencias";
import { apresentarProcesso, apresentarTexto, nomeCurto as primeiro } from "@/lib/texto";
import { EtiquetaMaxima } from "./AlertaMaxima";
import { DeslizarConferida } from "./DeslizarConferida";
import { jaEncaminhada, vaiParaAssinatura } from "@/lib/assinatura-prov";

/**
 * Providência "fechadinha" (Providências 3.0), no desenho da fila de assinaturas (16/12/2026): etiquetas em
 * cima, o comando em destaque, quem pediu e o processo embaixo. O que espera conferência traz o deslizar ao lado.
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

export function LinhaProv({ p, hoje, eventoNome = "", mostrarEvento = true, abrir = false, euNome = "", podeMover = false, magistrado = false, podeAssumir = false, equipe = [] }: {
  p: ProvView; hoje: string; eventoNome?: string; mostrarEvento?: boolean; abrir?: boolean;
  euNome?: string; podeMover?: boolean; magistrado?: boolean; podeAssumir?: boolean; equipe?: string[];
}) {
  const comServidor = p.situacao === "pendente" || p.situacao === "andamento" || p.situacao === "aguardando" || p.situacao === "ajuste";
  const urgente = p.urgente && comServidor;
  const vencida = comServidor && p.prazo && p.prazo < hoje;
  const descA = apresentarTexto(p.descricao);
  const com = p.responsavel || p.para;
  const eu = (n: string) => (n === euNome ? "você" : primeiro(n));
  const situacao = p.situacao === "cumprida" && vaiParaAssinatura(p) && jaEncaminhada(p) ? "enviada p/ assinatura" : p.situacao === "pendente" && com ? "a fazer" : SIT_CURTA[p.situacao] || p.situacao;
  const titulo = p.comando || descA;
  const prazo = p.prazo && comServidor ? (vencida ? `venceu ${br(p.prazo)}` : p.prazo === hoje ? "vence hoje" : `até ${br(p.prazo)}`) : "";
  // Minuta já enviada à fila se encerra com a assinatura: aí não há o que deslizar.
  const confere = podeMover && p.situacao === "cumprida" && !(vaiParaAssinatura(p) && jaEncaminhada(p));
  return (
    <div className={`pl-caixa${confere ? " confere" : ""}${p.limite && comServidor ? " maxima" : ""}`}>
      <details className="pv-linha pl" open={abrir || undefined}>
        <summary>
          <span className="pl-tx">
            <span className="pl-etqs">
              {p.limite && comServidor ? <EtiquetaMaxima limite={p.limite} /> : urgente && <span className="pl-etq urg">Urgente</span>}
              {prazo && <span className={`pl-etq tn${p.prazo <= hoje ? " urg" : ""}`}>{prazo}</span>}
              {!confere && <span className={`pl-etq sit ${TOM[p.situacao]}`}>{situacao}</span>}
              {p.sistema && <span className="pl-etq">{p.sistema}</span>}
              {mostrarEvento && eventoNome && <span className="pl-etq ev">{eventoNome}</span>}
            </span>
            <span className="pl-tit">{titulo}</span>
            {p.comando && descA && <span className="pl-desc">{descA}</span>}
            <span className="pl-meta">
              <span>{p.situacao === "cumprida" ? "Cumprida por" : com ? "Com" : "Na fila:"} <b>{com ? eu(com) : p.setorDestino}</b></span>
              <span>pedido por {eu(p.por)}</span>
              {p.processo && <span className="tn pl-num">{apresentarProcesso(p.processo)}</span>}
              {p.apoios.length > 0 && <span title={"Apoio: " + p.apoios.join(" · ")}>{p.apoios.includes(euNome) ? "você em apoio" : `+${p.apoios.length} em apoio`}</span>}
            </span>
          </span>
          <svg className="pl-seta" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 7.5l5 5 5-5" /></svg>
        </summary>
        <div className="pv-aberta">
          <ProvidenciaItem p={p} hoje={hoje} podeMover={podeMover} magistrado={magistrado} euNome={euNome} podeAssumir={podeAssumir} equipe={equipe} conversa mostrarPara={false} />
        </div>
      </details>
      {confere && <DeslizarConferida id={p.id} titulo={titulo} />}
    </div>
  );
}
