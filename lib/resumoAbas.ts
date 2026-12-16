import type { Providencia } from "./providencias";

/** Textos curtos das abas (16/12/2026): o que vem primeiro, com quem está e o que vence. */
const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const curto = (n: string) => n.trim().split(/\s+/)[0];
const faz = (p: Providencia) => p.situacao !== "cumprida" && p.situacao !== "finalizada" && p.situacao !== "cancelada";

export const comQuem = (p: Providencia) => (p.responsavel || p.para ? curto(p.responsavel || p.para) : p.setorDestino);

export function primeira(l: Providencia[], euNome = ""): string {
  const p = l[0];
  if (!p) return "Nada por aqui.";
  const que = (p.comando || p.descricao.split(/\s+/).slice(0, 4).join(" ").replace(/(\s+(a|o|as|os|de|da|do|das|dos|e|em|para|ao|à))+$/i, "")).replace(/^./, (c) => c.toLowerCase());
  const quem = p.para === euNome || p.responsavel === euNome ? (p.por === euNome ? "" : `, pedido por ${curto(p.por)}`) : `, com ${comQuem(p)}`;
  return `Primeiro: ${que}${quem}${p.prazo ? `, prazo ${br(p.prazo)}` : ""}`;
}

export function distribuicao(l: Providencia[], de: (p: Providencia) => string = comQuem): string {
  const m = new Map<string, number>();
  for (const p of l) m.set(de(p), (m.get(de(p)) || 0) + 1);
  const o = [...m].sort((a, b) => b[1] - a[1]);
  const r = o.slice(3).reduce((s, x) => s + x[1], 0);
  return o.slice(0, 3).map(([k, v]) => `${k} ${v}`).join(" · ") + (r ? ` · outros ${r}` : "");
}

export function prazos(l: Providencia[], hoje: string): string | undefined {
  const v = l.filter((p) => faz(p) && p.prazo && p.prazo < hoje).length;
  const h = l.filter((p) => faz(p) && p.prazo === hoje).length;
  return [v && `${v} com prazo vencido`, h && `${h} ${h === 1 ? "vence" : "vencem"} hoje`].filter(Boolean).join(" · ") || undefined;
}

/** Marca as abas cuja fonte não pôde ser lida (id → a leitura falhou): elas mostram "–" em vez de zero. */
export const faltou = <A extends { id: string }>(abas: A[], falhas: Record<string, boolean>): (A & { faltou?: boolean })[] =>
  abas.map((a) => (falhas[a.id] ? { ...a, faltou: true } : a));
