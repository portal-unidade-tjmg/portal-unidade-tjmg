/** Apresentação dos textos livres das providências (pedido do juiz, 11/12/2026):
 *  quem escreve EM CAIXA ALTA aparece com inicial maiúscula e pontuação final —
 *  só na exibição; o texto gravado na planilha não muda. */

const SIGLAS = ["INSS", "SEEU", "BNMP", "DEPOL", "CPHA", "DJE", "OAB", "CEJUSC", "AIJ", "ANPP", "TJMG", "CNJ", "RPV", "BPM", "MP", "HC", "CPF", "SISBAJUD", "CAC", "FAC"];

export function apresentarTexto(s: string): string {
  let t = (s || "").trim();
  if (!t) return t;
  const letras = t.replace(/[^A-Za-zÀ-ÿ]/g, "");
  const caps = letras.replace(/[^A-ZÀ-Þ]/g, "");
  if (letras.length > 12 && caps.length / Math.max(letras.length, 1) > 0.7) {
    t = t.toLowerCase();
    for (const g of SIGLAS) t = t.replace(new RegExp("\\b" + g.toLowerCase() + "\\b", "g"), g);
    t = t.replace(/\bpje\b/g, "PJe");
    t = t.replace(/\bdr(a?)\.? /g, (_m, a) => (a ? "Dra. " : "Dr. "));
  }
  t = t.replace(/(^|[.!?]\s+|\n\s*)([a-zà-ÿ])/g, (_m, antes, ch) => antes + ch.toUpperCase());
  if (!/[.!?…:,;]$/.test(t)) t += ".";
  return t;
}

/** Números de processo digitados sem pontuação (20 dígitos) aparecem no padrão do CNJ; só na exibição. */
export const apresentarProcesso = (s: string) =>
  (s || "").replace(/(?<!\d)(\d{7})(\d{2})(\d{4})(\d)(\d{2})(\d{4})(?!\d)/g, "$1-$2.$3.$4.$5.$6");

/** Vários processos num campo só ("5000397-… - 5003811-… -"): um por item, para a linha poder quebrar entre eles. */
export const separarProcessos = (s: string) =>
  apresentarProcesso(s).split(/\s+[-–]\s*|\s*[,;/]\s*|\s{2,}/).map((x) => x.trim()).filter(Boolean);

/** Dois primeiros nomes, sem parar na partícula ("Isabel de Souza", e não "Isabel de"). */
export function nomeCurto(n: string) {
  const p = (n || "").trim().split(/\s+/);
  return p.slice(0, /^(de|da|do|das|dos|e)$/i.test(p[1] || "") ? 3 : 2).join(" ");
}
