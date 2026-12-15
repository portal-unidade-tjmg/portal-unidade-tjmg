/**
 * Providência que termina em assinatura do juiz (15/12/2026): quem pede já diz o ato, a urgência e o caminho;
 * quem cumpre encaminha com um botão. Os dados vão numa última linha do texto da providência — legível na planilha e
 * no e-mail — e o site os separa na leitura. Assim não há coluna nova nem versão nova do Apps Script.
 */
export type DadosAssinatura = { ato: string; urgencia: string; destino: "juiz" | "conferencia" };

const LINHA = /\n*\[Para assinatura: ato: ([^|\]\n]*) \| urgência: ([^|\]\n]*) \| caminho: ([^|\]\n]*)\]\s*$/;
const limpo = (s: string) => s.replace(/[|\]\n[]/g, " ").trim().slice(0, 80);

export function juntarAssinatura(descricao: string, a?: DadosAssinatura | null) {
  if (!a) return descricao;
  const caminho = a.destino === "conferencia" ? "conferência da chefia" : "direto ao juiz";
  return `${descricao}\n\n[Para assinatura: ato: ${limpo(a.ato) || "a definir"} | urgência: ${limpo(a.urgencia) || "a definir"} | caminho: ${caminho}]`;
}

export function separarAssinatura(texto: string): { descricao: string; assinatura: DadosAssinatura | null } {
  const m = texto.match(LINHA);
  if (!m) return { descricao: texto, assinatura: null };
  const v = (s: string) => (s.trim() === "a definir" ? "" : s.trim());
  return {
    descricao: texto.slice(0, m.index).trimEnd(),
    assinatura: { ato: v(m[1]), urgencia: v(m[2]), destino: /confer/i.test(m[3]) ? "conferencia" : "juiz" },
  };
}

/** Começo da nota que marca, no histórico, que o documento já foi para a assinatura. */
export const MARCA_ASSINATURA = "Encaminhada para assinatura";

type P = { comando: string; descricao: string; assinatura: DadosAssinatura | null; historico: { situacao: string; nota: string }[] };

/** O comando pede um documento que o juiz assina (minuta, decisão, sentença…). */
export const comandoDeMinuta = (comando: string) => /minut|assinatura|sentenciar|(elaborar|fazer|redigir)\s+(a\s+|o\s+)?(decis|despach|senten)/i.test(comando);

/** A providência termina em assinatura: dito no pedido, pelo comando ou, sem comando, pelo texto. */
export const vaiParaAssinatura = (p: P) =>
  Boolean(p.assinatura) || comandoDeMinuta(p.comando) || (!p.comando && /\bminut(a|ar|e)\b/i.test(p.descricao));

/** Já encaminhada; uma reabertura para ajuste depois disso zera a marca. */
export function jaEncaminhada(p: Pick<P, "historico">) {
  for (let i = p.historico.length - 1; i >= 0; i--) {
    if (p.historico[i].situacao === "ajuste") return false;
    if (p.historico[i].nota.startsWith(MARCA_ASSINATURA)) return true;
  }
  return false;
}

/** Tipo de ato sugerido pelo texto, se houver um só possível entre as opções do formulário. */
export function atoSugerido(texto: string, atos: string[]) {
  const regras: [RegExp, RegExp][] = [[/senten/i, /^senten/i], [/decis|liminar|tutela/i, /^decis/i], [/despach/i, /^despach/i], [/alvar/i, /^alvar/i]];
  const achados = regras.filter(([t]) => t.test(texto)).map(([, o]) => atos.find((a) => o.test(a))).filter(Boolean) as string[];
  return achados.length === 1 ? achados[0] : "";
}

export const semIcone = (u: string) => u.replace(/^[^\p{L}\p{N}]+/u, "").trim();

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const minutos = (s: string) => {
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/);
  return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) / 6e4 : NaN;
};

type Candidata = P & { processo: string; situacao: string; historico: { em: string; situacao: string; nota: string }[] };

/**
 * A providência que o juiz encerra ao assinar (15/12/2026): cumprida, encaminhada para assinatura e com o mesmo
 * processo e o mesmo ato. Havendo mais de uma, vale a encaminhada na hora do pedido; na dúvida, nenhuma — o juiz finaliza.
 */
export function daAssinatura<T extends Candidata>(provs: T[], pedido: { recebido: string; processo: string; ato: string }): T | undefined {
  const num = (s: string) => s.replace(/\D/g, "");
  const ato = semAcento(pedido.ato);
  const achadas: { p: T; em: string }[] = [];
  for (const p of provs) {
    if (p.situacao !== "cumprida" || !jaEncaminhada(p)) continue;
    const h = [...p.historico].reverse().find((x) => x.nota.startsWith(MARCA_ASSINATURA))!;
    const dados = h.nota.match(/^[^:]*: (.+?) · .*?(?: · processo ([^·]+))?(?: · substituindo .*)?$/);
    const processo = (dados?.[2] || p.processo).trim();
    const mesmo = num(processo).length >= 15 ? num(pedido.processo).includes(num(processo)) : processo !== "" && semAcento(processo) === semAcento(pedido.processo);
    // Pedido feito fora da providência não diz o ato na marca: confere pelo que a providência pede.
    const mesmoAto = dados ? semAcento(dados[1]) === ato
      : p.assinatura?.ato ? semAcento(p.assinatura.ato) === ato : ato.length > 4 && semAcento(`${p.comando} ${p.descricao}`).includes(ato.slice(0, 6));
    if (mesmo && mesmoAto) achadas.push({ p, em: h.em });
  }
  if (achadas.length <= 1) return achadas[0]?.p;
  const perto = achadas.filter((x) => Math.abs(minutos(x.em) - minutos(pedido.recebido)) <= 5);
  return perto.length === 1 ? perto[0].p : undefined;
}
