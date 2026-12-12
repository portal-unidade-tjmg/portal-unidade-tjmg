import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet } from "./google";
import { chamar } from "./despachos";
import { getPauta, type Audiencia } from "./dados";
import { ymd } from "./datas";

/**
 * Conferência de preparo das audiências: 15 dias antes, cada audiência da Pauta
 * entra na lista; um servidor assume, marca o checklist e cadastra os participantes.
 * Fica na aba "Preparo audiências" da planilha do mural (grava o Apps Script).
 */

import { DIAS_ALERTA, DIAS_ANTES, SITUACOES, type Participante, type Preparo, type Situacao } from "./preparo-tipos";
export * from "./preparo-tipos";

export type AudienciaPreparo = { aud: Audiencia; dia: string; prep: Preparo; diasFaltam: number; alerta: boolean };

const ehAudiencia = (a: Audiencia) => a.tipo === "crime" || a.tipo === "civel" || a.tipo === "audiencia";

function vazio(id: string): Preparo {
  return { id, responsavel: "", situacao: "pendente", itens: {}, participantes: [], obs: "", atualizadoEm: "", atualizadoPor: "", historico: [] };
}

function json<T>(s: string | undefined, padrao: T): T {
  try {
    return s ? (JSON.parse(s) as T) : padrao;
  } catch {
    return padrao;
  }
}

const memoria = new Map<string, Preparo>();

async function lerPreparos(): Promise<Map<string, Preparo>> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) return memoria;
  let rows: string[][] = [];
  let hist: string[][] = [];
  try {
    [rows, hist] = await Promise.all([
      readSheet(config.sheetMuralId, "'Preparo audiências'!A2:L5000", 0),
      readSheet(config.sheetMuralId, "'Preparo – histórico'!A2:D30000", 0).catch(() => []),
    ]);
  } catch {
    return new Map(); // aba criada no primeiro registro
  }
  const m = new Map<string, Preparo>();
  for (const r of rows) {
    if (!r[0]) continue;
    m.set(r[0], {
      id: r[0],
      responsavel: r[4] || "",
      situacao: ((r[6] || "") in SITUACOES ? r[6] : "pendente") as Situacao,
      itens: json(r[7], {}),
      participantes: json(r[8], []),
      obs: r[9] || "",
      atualizadoEm: (r[10] || "").slice(0, 16),
      atualizadoPor: r[11] || "",
      historico: [],
    });
  }
  for (const h of hist) {
    const p = m.get(h[0]);
    if (p) p.historico.push({ em: (h[1] || "").slice(0, 16), por: h[2] || "", acao: h[3] || "" });
  }
  return m;
}

/** Audiências dos próximos 15 dias, com o preparo de cada uma. */
export async function getAudienciasPreparo(): Promise<{ lista: AudienciaPreparo[]; exemplo: boolean } | null> {
  const hoje = ymd();
  const [pauta, preps] = await Promise.all([getPauta(hoje, DIAS_ANTES + 1), lerPreparos()]);
  const agora = Date.now();
  const lista: AudienciaPreparo[] = [];
  for (const d of pauta.dias) {
    for (const a of d.audiencias) {
      if (!ehAudiencia(a) || a.end.getTime() < agora) continue;
      const prep = preps.get(a.id) || vazio(a.id);
      const diasFaltam = Math.round((Date.parse(d.ymd + "T12:00:00-03:00") - Date.parse(hoje + "T12:00:00-03:00")) / 86400000);
      lista.push({ aud: a, dia: d.ymd, prep, diasFaltam, alerta: prep.situacao !== "pronta" && diasFaltam <= DIAS_ALERTA });
    }
  }
  return { lista, exemplo: pauta.exemplo };
}

export function resumoPreparo(lista: AudienciaPreparo[]) {
  return {
    total: lista.length,
    prontas: lista.filter((x) => x.prep.situacao === "pronta").length,
    risco: lista.filter((x) => x.prep.situacao === "risco").length,
    semResp: lista.filter((x) => !x.prep.responsavel && x.prep.situacao !== "pronta").length,
    alerta: lista.filter((x) => x.alerta).length,
  };
}

export async function gravarPreparo(d: {
  op: "assumir" | "liberar" | "salvar" | "atribuir";
  id: string;
  por: string;
  email: string;
  data?: string;
  titulo?: string;
  processo?: string;
  forcar?: boolean;
  /** Atribuir (só o juiz): servidor que passa a responsável pela conferência. */
  alvo?: string;
  situacao?: Situacao;
  itens?: Preparo["itens"];
  participantes?: Participante[];
  obs?: string;
}): Promise<{ ok?: boolean; erro?: string }> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "").slice(0, 16);
    const p = memoria.get(d.id) || vazio(d.id);
    if (d.op === "assumir") {
      if (p.responsavel && p.responsavel !== d.por && !d.forcar) return { erro: `Esta conferência já está com ${p.responsavel}.` };
      p.responsavel = d.por;
      if (p.situacao === "pendente") p.situacao = "conferencia";
      p.historico.push({ em: agora, por: d.por, acao: "Assumiu a conferência" });
    } else if (d.op === "liberar") {
      p.historico.push({ em: agora, por: d.por, acao: `Deixou a conferência (era de ${p.responsavel || "ninguém"})` });
      p.responsavel = "";
    } else if (d.op === "atribuir") {
      if (p.responsavel) return { erro: `Esta conferência já está com ${p.responsavel}.` };
      p.responsavel = d.alvo || "";
      if (p.situacao === "pendente") p.situacao = "conferencia";
      p.historico.push({ em: agora, por: d.por, acao: `Atribuída a ${d.alvo} pelo juiz` });
    } else {
      const antes = p.situacao;
      Object.assign(p, { situacao: d.situacao || p.situacao, itens: d.itens || {}, participantes: d.participantes || [], obs: d.obs || "" });
      if (!p.responsavel) p.responsavel = d.por;
      p.historico.push({ em: agora, por: d.por, acao: antes !== p.situacao ? `Situação: ${SITUACOES[p.situacao]}` : "Checklist atualizado" });
    }
    p.atualizadoEm = agora;
    p.atualizadoPor = d.por;
    memoria.set(d.id, p);
    return { ok: true };
  }
  const r = await chamar<{ ok?: boolean; erro?: string }>({ acao: "preparo", ...d });
  return r || { erro: "Não foi possível salvar agora. Tente de novo em alguns minutos." };
}
