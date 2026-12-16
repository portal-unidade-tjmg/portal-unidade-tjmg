import "server-only";
import { config, demoMode } from "./config";
import { entrarNaFila, lerFormulario } from "./formulario";
import { incluirConferencia, listarConferencia } from "./conferencia";
import { getAssinados, getFila } from "./dados";
import { aoVivo } from "./google";

/** Opções do formulário de assinaturas quando o Google não responde (e na demonstração). */
export const PADRAO = {
  sistemas: ["eproc", "PJe", "SEEU", "SEI", "BNMP", "Depox"],
  atos: ["Despacho", "Decisão", "Sentença", "Alvará", "Mandado", "Ofício", "Carta precatória", "Guia de execução", "Certidão"],
  urgencias: [
    "🔴 Réu preso / alvará de soltura",
    "🔴 Liminar / tutela de urgência",
    "🔴 CGJ/CNJ",
    "🟠 Prazo vence hoje",
    "🟡 Audiência próxima",
  ],
};

export async function opcoesPedido() {
  const est = demoMode ? null : await lerFormulario();
  return {
    sistemas: est?.sistema?.opcoes.length ? est.sistema.opcoes : PADRAO.sistemas,
    sistemaOutro: est?.sistema?.outro ?? true,
    atos: est?.ato?.opcoes.length ? est.ato.opcoes : PADRAO.atos,
    atoOutro: est?.ato?.outro ?? true,
    urgencias: est?.urgencia?.opcoes.length ? est.urgencia.opcoes : PADRAO.urgencias,
  };
}

export type CamposPedido = { destino: string; nome: string; sistema: string; sistemaOutro: string; processo: string; ato: string; atoOutro: string; urgencia: string; obs: string };

/** Confere e envia um pedido de assinatura: à fila do juiz ou à conferência da chefia. "" = enviado; senão, o erro. */
export async function enviarParaAssinatura(campos: CamposPedido, email: string): Promise<string> {
  const falta: string[] = [];
  if (!campos.nome) falta.push("seu nome");
  if (!campos.sistema || (campos.sistema === "__outro__" && !campos.sistemaOutro)) falta.push("o sistema");
  if (!campos.processo) falta.push("o número do processo");
  if (!campos.ato || (campos.ato === "__outro__" && !campos.atoOutro)) falta.push("o tipo de ato");
  if (!campos.urgencia) falta.push("a urgência");
  if (falta.length) return `Falta preencher ${falta.join(", ").replace(/, ([^,]*)$/, " e $1")}.`;
  if (demoMode) return "";

  if (config.formUrl) {
    const est = await lerFormulario();
    if (!est) return "Não foi possível falar com o formulário do Google agora. Tente de novo em instantes ou use o link do formulário em Pedir assinatura.";
    const valido = (q: { opcoes: string[]; outro: boolean } | undefined, v: string) =>
      !q || q.opcoes.includes(v) || (v === "__outro__" && q.outro);
    if (!valido(est.sistema, campos.sistema) || !valido(est.ato, campos.ato) || !valido(est.urgencia, campos.urgencia)) {
      return "O formulário do Google mudou. Recarregue a página e tente de novo.";
    }
  }
  if (campos.destino === "conferencia") {
    const { destino: _d, ...p } = campos;
    void _d;
    const r = await incluirConferencia({ ...p, email: email.toLowerCase() });
    return !r || r.erro ? r?.erro || "Não foi possível enviar para conferência agora. Tente de novo em instantes." : "";
  }
  return (await entrarNaFila({ ...campos, email: email.toLowerCase() })) || "";
}

const iso = (s: string) => s.replace(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2}).*$/, (_, d, m, a, h, n) => `${a}-${m}-${d} ${h.padStart(2, "0")}:${n}`);

/**
 * Existe mesmo um pedido de assinatura deste processo, feito depois da providência? Procura na fila do juiz, na conferência
 * da chefia e entre as assinadas. null = não deu para ler. (16/12/2026: "Já pedi a assinatura" só registrava, sem conferir,
 * e a minuta parecia enviada sem estar na fila.)
 */
export async function pedidoExiste(processo: string, desde: string): Promise<boolean | null> {
  const num = (s: string) => s.replace(/\D/g, "");
  const alvo = num(processo).slice(0, 13); // sem o final 8.13.0000, que muitos não digitam
  const mesmo = (s: string) => (alvo.length === 13 ? num(s).includes(alvo) : s.trim().toLowerCase() === processo.trim().toLowerCase());
  const de = iso(desde);
  const [fila, confs, assinados] = await Promise.all([aoVivo(() => getFila(0)), aoVivo(listarConferencia), aoVivo(() => getAssinados(60, 0))]);
  if (fila?.pedidos.some((p) => mesmo(p.processo) && iso(p.recebido) >= de)) return true;
  if (confs?.some((p) => mesmo(p.processo) && p.situacao !== "devolvido" && iso(p.recebido) >= de)) return true;
  if (assinados?.some((p) => mesmo(p.processo) && p.chave >= de)) return true;
  return fila && confs && assinados ? false : null;
}
