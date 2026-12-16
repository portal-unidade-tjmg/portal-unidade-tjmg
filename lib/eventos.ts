import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet, soSeNaoExiste } from "./google";
import { chamar } from "./despachos";

/**
 * Eventos (Providências 3.0, 11/12/2026): um "projeto" da unidade — júri, correição,
 * mutirão — que agrupa providências e tem uma EQUIPE. Quem está na equipe vê todas
 * as providências do evento (mesmo entre colegas) e ganha o botão do evento na mesa.
 * Aba "Eventos" da planilha do mural; quem grava é o Apps Script (ação `evento`).
 * O catálogo de comandos (aba "Comandos") padroniza os pedidos; o juiz gerencia no portal.
 */

export type Evento = {
  id: string;
  nome: string;
  processo: string;
  data: string; // aaaa-mm-dd ou ""
  criadoPor: string;
  criadaEm: string;
  grande: boolean; // grande evento: vira botão no topo da mesa e de Providências
  equipe: string[]; // nomes, como na aba Equipe/Acessos
  pedidos: string[]; // pedidos de acompanhamento aguardando aprovação
  situacao: "aberta" | "encerrada";
};

const nomes = (txt: string) => (txt || "").split(";").map((s) => s.trim()).filter(Boolean);

const memEventos: Evento[] = [];
const memComandos: { nome: string; ativo: boolean }[] = [];
let semeado = false;
function exemplo() {
  if (!semeado) {
    semeado = true;
    memEventos.push(
      { id: "ev1", nome: "Júri 15/12", processo: "0001234-56.2026.8.13.0000", data: "2026-12-15", criadoPor: "Chefe de Secretaria (exemplo)", criadaEm: "08/12/2026 08:25", grande: true, equipe: ["Chefe de Secretaria (exemplo)", "Servidor B (exemplo)", "Servidora A (exemplo)"], pedidos: ["Servidor C (exemplo)"], situacao: "aberta" },
      { id: "ev2", nome: "Correição 20/01", processo: "", data: "2027-01-20", criadoPor: "Chefe de Secretaria (exemplo)", criadaEm: "09/12/2026 15:00", grande: true, equipe: ["Chefe de Secretaria (exemplo)"], pedidos: [], situacao: "aberta" },
    );
    for (const c of ["Expedir ofício", "Requisitar réu preso", "Intimar", "Expedir mandado", "Cumprir mandado", "Certificar", "Juntar documento", "Elaborar minuta", "Agendar / reservar", "Contatar por telefone", "Expedir alvará", "Preparar audiência", "Elaborar cálculo"])
      memComandos.push({ nome: c, ativo: true });
  }
}

export async function getEventos(): Promise<Evento[]> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    exemplo();
    return [...memEventos];
  }
  let rows: string[][] = [];
  try {
    rows = await readSheet(config.sheetMuralId, "'Eventos'!A2:J1000", 60);
  } catch (e) {
    return soSeNaoExiste(e); // aba ainda não criada (migração pendente)
  }
  return rows
    .filter((r) => r[0] && r[1])
    .map((r) => ({
      id: r[0].trim(),
      nome: (r[1] || "").trim(),
      processo: (r[2] || "").trim(),
      data: (r[3] || "").trim().slice(0, 10),
      criadoPor: (r[4] || "").trim(),
      criadaEm: (r[5] || "").slice(0, 16),
      grande: /^sim$/i.test((r[6] || "").trim()),
      equipe: nomes(r[7] || ""),
      pedidos: nomes(r[8] || ""),
      situacao: /encerrada/i.test(r[9] || "") ? "encerrada" : "aberta",
    }));
}

/** O catálogo de comandos em vigor (só os ativos), na ordem da planilha. */
export async function getComandos(): Promise<string[]> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    exemplo();
    return memComandos.filter((c) => c.ativo).map((c) => c.nome);
  }
  try {
    const rows = await readSheet(config.sheetMuralId, "'Comandos'!A2:B200", 120);
    return rows.filter((r) => r[0] && !/retirado/i.test(r[1] || "")).map((r) => r[0].trim());
  } catch {
    return [];
  }
}

/** Está na equipe do evento (o criador conta). */
export const participaDoEvento = (ev: Evento, nome: string) => ev.criadoPor === nome || ev.equipe.includes(nome);

/** Evento que ainda aparece como botão: aberto e com a data de hoje em diante (ou sem data). */
export const eventoAtivo = (ev: Evento, hoje: string) => ev.situacao === "aberta" && (!ev.data || ev.data >= hoje);

/** Na faixa dos grandes eventos: os ativos e os que passaram há até 30 dias e ainda não foram encerrados (16/12/2026). */
export const eventoNaFaixa = (ev: Evento, hoje: string) =>
  ev.grande && ev.situacao === "aberta" && (!ev.data || ev.data >= hoje || Date.parse(hoje) - Date.parse(ev.data) <= 30 * 864e5);

/** "hoje", "amanhã", "em 12 dias", "passou há 3 dias". */
export function quandoEvento(data: string, hoje: string): string {
  if (!data) return "sem data";
  const n = Math.round((Date.parse(data) - Date.parse(hoje)) / 864e5);
  return n === 0 ? "hoje" : n === 1 ? "amanhã" : n > 1 ? `em ${n} dias` : n === -1 ? "foi ontem" : `passou há ${-n} dias`;
}

export async function gravarEvento(
  op: "criar" | "equipe" | "acompanhar" | "aprovar" | "recusar" | "encerrar",
  d: { por: string; id?: string; nome?: string; processo?: string; data?: string; grande?: boolean; acaoEq?: "incluir" | "retirar"; quem?: string },
): Promise<{ ok?: boolean; erro?: string; id?: string }> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    exemplo();
    const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "").slice(0, 16);
    if (op === "criar") {
      const id = "ev" + Math.random().toString(36).slice(2, 8);
      memEventos.push({ id, nome: d.nome || "", processo: d.processo || "", data: d.data || "", criadoPor: d.por, criadaEm: agora, grande: Boolean(d.grande), equipe: [d.por], pedidos: [], situacao: "aberta" });
      return { ok: true, id };
    }
    const ev = memEventos.find((e) => e.id === d.id);
    if (!ev) return { erro: "Evento não encontrado." };
    const quem = (d.quem || "").trim();
    if (op === "equipe") {
      if (d.acaoEq === "retirar") ev.equipe = ev.equipe.filter((n) => n !== quem);
      else if (quem && !ev.equipe.includes(quem)) ev.equipe.push(quem);
      return { ok: true };
    }
    if (op === "acompanhar") {
      if (ev.equipe.includes(quem)) return { erro: "Você já está na equipe." };
      if (quem && !ev.pedidos.includes(quem)) ev.pedidos.push(quem);
      return { ok: true };
    }
    if (op === "aprovar" || op === "recusar") {
      ev.pedidos = ev.pedidos.filter((n) => n !== quem);
      if (op === "aprovar" && quem && !ev.equipe.includes(quem)) ev.equipe.push(quem);
      return { ok: true };
    }
    ev.situacao = "encerrada";
    return { ok: true };
  }
  const r = await chamar<{ ok?: boolean; erro?: string; id?: string }>({ acao: "evento", op, id: d.id, nome: op === "criar" ? d.nome : d.quem, processo: d.processo, data: d.data, grande: d.grande, acaoEq: d.acaoEq, por: d.por });
  return r || { erro: "Não foi possível salvar agora. Tente de novo em alguns minutos." };
}

export async function gravarComando(op: "incluir" | "retirar", nome: string, por: string): Promise<{ ok?: boolean; erro?: string }> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    exemplo();
    const c = memComandos.find((x) => x.nome.toLowerCase() === nome.toLowerCase());
    if (op === "incluir") {
      if (c) c.ativo = true;
      else memComandos.push({ nome, ativo: true });
      return { ok: true };
    }
    if (!c) return { erro: "Comando não encontrado." };
    c.ativo = false;
    return { ok: true };
  }
  const r = await chamar<{ ok?: boolean; erro?: string }>({ acao: "comando", op, nome, por });
  return r || { erro: "Não foi possível salvar agora. Tente de novo em alguns minutos." };
}
