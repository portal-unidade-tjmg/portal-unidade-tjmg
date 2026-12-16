import "server-only";
import { config, googleConfigured } from "./config";
import { planilhaMudou, readSheet } from "./google";

/**
 * Agendamento de despachos com advogados.
 * Quem grava na agenda e manda o e-mail é o Apps Script (app da Web) do gabinete;
 * o portal só consulta os horários livres e repassa o pedido.
 * O endereço do app e a chave secreta ficam na aba oculta "Config" da planilha do mural.
 */

type Cfg = { url: string; chave: string };

async function cfg(): Promise<Cfg | null> {
  if (!googleConfigured || !config.sheetMuralId) return null;
  try {
    const rows = await readSheet(config.sheetMuralId, "Config!A1:B2", 300);
    const chave = (rows[0]?.[1] || "").trim();
    const url = (rows[1]?.[1] || "").trim();
    return chave && /^https:\/\/script\.google\.com\//.test(url) ? { url, chave } : null;
  } catch {
    return null;
  }
}

/** Ações que só leem; as demais gravam, e a próxima leitura tem de buscar na planilha. */
const SO_LEEM = new Set(["horarios", "despachos", "fotosPasta", "produtividade"]);

export async function chamar<T>(corpo: Record<string, unknown>): Promise<T | null> {
  const c = await cfg();
  if (!c) return null;
  try {
    const res = await fetch(c.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...corpo, chave: c.chave }),
      cache: "no-store",
      redirect: "follow",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    // Também na falha: a gravação pode ter chegado à planilha antes de a resposta se perder.
    if (!SO_LEEM.has(String(corpo.acao)) && !(corpo.acao === "raiox" && corpo.op === "ler")) planilhaMudou();
  }
}

export const DESPACHO_MINUTOS = 10;

export async function despachosDisponivel() {
  return Boolean(await cfg());
}

/** Lista de horários livres (ISO, UTC). null = serviço indisponível. */
export async function horariosLivres(): Promise<string[] | null> {
  const r = await chamar<{ horarios?: string[]; erro?: string }>({ acao: "horarios" });
  return r?.horarios ?? null;
}

export type PedidoDespacho = {
  inicio: string;
  modalidade?: "video" | "presencial";
  nome: string;
  oab: string;
  email: string;
  telefone: string;
  processo: string;
  assunto: string;
};

export async function agendarDespacho(p: PedidoDespacho & { prioridade?: boolean }) {
  return chamar<{ ok?: boolean; erro?: string; inicio?: string; link?: string }>({ acao: "agendar", ...p });
}

/** Um servidor agenda o despacho em nome do advogado; a confirmação por e-mail vai para o advogado. */
export async function agendarDespachoInterno(p: PedidoDespacho & { porServidor: string }) {
  return chamar<{ ok?: boolean; erro?: string; inicio?: string; link?: string; modalidade?: string }>({ acao: "agendarInterno", ...p });
}

/** Dias (aaaa-mm-dd) com restrição de despacho (aba "Sem presencial" da planilha do mural):
 *  alcance "video" = só videoconferência; "nada" = sem atendimento (o dia some das opções da advocacia). */
export type DiaSemPresencial = { data: string; motivo: string; alcance: "video" | "nada" };

export async function diasSemPresencial(): Promise<DiaSemPresencial[]> {
  if (!googleConfigured || !config.sheetMuralId) return [];
  try {
    const rows = await readSheet(config.sheetMuralId, "'Sem presencial'!A2:E500", 60);
    return rows
      .map((r) => ({ data: (r[0] || "").trim(), motivo: (r[1] || "").trim(), alcance: (/nada|nenhum|sem atendimento/i.test((r[4] || "").trim()) ? "nada" : "video") as "video" | "nada" }))
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.data))
      .sort((a, b) => a.data.localeCompare(b.data));
  } catch {
    return [];
  }
}

export async function marcarSemPresencial(p: { op: "incluir" | "remover"; data: string; ate?: string; motivo?: string; por?: string; alcance?: "video" | "nada" }) {
  return chamar<{ ok?: boolean; erro?: string }>({ acao: "semPresencial", ...p });
}

export type DespachoMarcado = { id: string; titulo: string; inicio: string; fim: string; email: string; processo: string; descricao: string };

/** Despachos marcados (próximos 60 dias). Com e-mail, só os desse advogado. null = serviço indisponível. */
export async function listarDespachos(email?: string): Promise<DespachoMarcado[] | null> {
  const r = await chamar<{ despachos?: DespachoMarcado[] }>({ acao: "despachos", email: email || "" });
  return r?.despachos ?? null;
}

export async function cancelarDespacho(p: { id: string; email?: string; por: string; motivo?: string }) {
  return chamar<{ ok?: boolean; erro?: string; quando?: string }>({ acao: "cancelarDespacho", ...p });
}

/** Pedido de prioridade feito pela área de despacho: vai para o gabinete (planilha + e-mail). */
export async function encaminharPrioridade(p: Omit<PedidoDespacho, "inicio"> & { despacho?: string }) {
  return chamar<{ ok?: boolean; erro?: string }>({ acao: "priorizar", ...p });
}

export type PedidoAvulso = {
  recebido: string;
  ymd: string;
  advogado: string;
  oab: string;
  email: string;
  telefone: string;
  processo: string;
  motivo: string;
  despacho: string; // "não" ou dd/mm/aaaa hh:mm
};

/** Pedidos de prioridade que chegaram pela área de despacho, do mês pedido (aaaa-mm). */
export async function pedidosAvulsos(mes: string): Promise<PedidoAvulso[]> {
  if (!googleConfigured || !config.sheetMuralId) {
    return [{ recebido: "04/12/2026 12:50", ymd: "2026-12-04", advogado: "Advogado Exemplo", oab: "MG 55.555", email: "exemplo3@gmail.com", telefone: "", processo: "5000999-33.2026.8.13.0000", motivo: "[Réu preso (processo criminal com réu preso)] Réu preso há 90 dias sem audiência designada.", despacho: "não" }];
  }
  try {
    const rows = await readSheet(config.sheetMuralId, "'Pedidos de prioridade'!A2:H2000", 120);
    const out: PedidoAvulso[] = [];
    for (const r of rows) {
      const m = (r[0] || "").match(/^(\d{2})\/(\d{2})\/(\d{4})/);
      if (!m) continue;
      const ymd = `${m[3]}-${m[2]}-${m[1]}`;
      if (ymd.slice(0, 7) !== mes) continue;
      out.push({
        recebido: (r[0] || "").slice(0, 16), ymd,
        advogado: r[1] || "", oab: r[2] || "", email: r[3] || "", telefone: r[4] || "",
        processo: r[5] || "", motivo: r[6] || "", despacho: r[7] || "não",
      });
    }
    return out.reverse();
  } catch {
    return [];
  }
}

/** Exemplo para o modo demonstração (computador do desenvolvedor). */
export function horariosExemplo(): string[] {
  const out: string[] = [];
  const base = new Date();
  for (let d = 1; out.length < 40 && d < 15; d++) {
    const dia = new Date(base.getTime() + d * 86400000);
    const dow = dia.getUTCDay();
    if (dow === 0 || dow === 6) continue;
    for (let m = 13 * 60; m < 17 * 60; m += 10) {
      if ((m / 10 + d) % 3 === 0) continue; // alguns ocupados
      const t = new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth(), dia.getUTCDate(), Math.floor(m / 60) + 3, m % 60));
      out.push(t.toISOString());
    }
  }
  return out;
}

