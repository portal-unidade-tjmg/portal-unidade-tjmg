import type { ProvView } from "@/components/Providencias";

/** Busca e filtros da página Providências (16/12/2026). Regras puras, sem tela. */
export type FiltroProv = { q: string; sit: "" | "abertas" | "conferir" | "encerradas"; quem: string; sistema: string; so: "" | "maxima" | "urgentes" | "vencidas" };
export const FILTRO_VAZIO: FiltroProv = { q: "", sit: "", quem: "", sistema: "", so: "" };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const iso = (s: string) => s.replace(/^(\d{2})\/(\d{2})\/(\d{4})(.*)$/, "$3-$2-$1$4");
export const encerrada = (p: ProvView) => p.situacao === "finalizada" || p.situacao === "cancelada";
const aFazer = (p: ProvView) => !encerrada(p) && p.situacao !== "cumprida";

export const temFiltro = (f: FiltroProv) => Boolean(f.q.trim() || f.sit || f.quem || f.sistema || f.so);

/** Todas as palavras precisam aparecer. Número (5 dígitos ou mais) vale pelo número do processo, com ou sem pontos e traço. */
function casaTexto(p: ProvView, q: string) {
  const palavras = norm(q).split(/\s+/).filter(Boolean);
  if (!palavras.length) return true;
  const digitos = `${p.processo} ${p.descricao}`.replace(/\D/g, "");
  const texto = norm([p.processo, p.descricao, p.comando, p.sistema, p.por, p.para, p.responsavel, p.setorDestino, p.resposta, ...p.apoios, ...p.historico.map((h) => h.nota)].join(" "));
  return palavras.every((w) => {
    const d = w.replace(/\D/g, "");
    return texto.includes(w) || (d.length >= 5 && /^[\d.\-/]+$/.test(w) && digitos.includes(d));
  });
}

/** "Setor: X" ou o nome de quem pediu, recebeu, assumiu ou apoia. */
const envolve = (p: ProvView, quem: string) =>
  quem.startsWith("Setor: ") ? p.setorDestino === quem.slice(7) : [p.por, p.para, p.responsavel, ...p.apoios].includes(quem);

export function filtrarProv(lista: ProvView[], f: FiltroProv, hoje: string) {
  return lista
    .filter((p) =>
      (!f.sit || (f.sit === "encerradas" ? encerrada(p) : f.sit === "conferir" ? p.situacao === "cumprida" : aFazer(p))) &&
      (!f.quem || envolve(p, f.quem)) &&
      (!f.sistema || p.sistema === f.sistema) &&
      (!f.so || (aFazer(p) && (f.so === "maxima" ? Boolean(p.limite) : f.so === "urgentes" ? p.urgente : Boolean(p.prazo) && p.prazo < hoje))) &&
      casaTexto(p, f.q))
    // Em aberto primeiro (urgente, prazo, pedido); depois as encerradas, da mais recente para a mais antiga.
    .sort((a, b) => Number(encerrada(a)) - Number(encerrada(b)) || (encerrada(a)
      ? iso(b.alteradoEm || b.em).localeCompare(iso(a.alteradoEm || a.em))
      : (a.limite || "9999").localeCompare(b.limite || "9999") || Number(b.urgente) - Number(a.urgente) || (a.prazo || "9999").localeCompare(b.prazo || "9999") || iso(a.em).localeCompare(iso(b.em))));
}

/** Quem e quais sistemas aparecem na lista, para os seletores. */
export function opcoesProv(lista: ProvView[]) {
  const o = (l: string[]) => [...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return { pessoas: o(lista.flatMap((p) => [p.por, p.para, p.responsavel, ...p.apoios])), setores: o(lista.map((p) => p.setorDestino)), sistemas: o(lista.map((p) => p.sistema)) };
}
