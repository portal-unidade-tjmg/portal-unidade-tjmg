import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet, soSeNaoExiste } from "./google";
import { chamar } from "./despachos";
import { getPauta, type Audiencia } from "./dados";
import { ymd } from "./datas";

/**
 * Preparo das audiências: as audiências da unidade (agenda do gabinete) dos próximos 60 dias
 * entram na lista, cada uma com a régua de marcos (D−45 a D) e a checklist por fases.
 * Cada item guarda quem marcou e quando. Fica na aba "Preparo audiências" da planilha
 * do mural (grava o Apps Script): a checklist vai em JSON na coluna "Itens".
 */

import { checklistVazio, DIAS_ALERTA, DIAS_ANTES, estadoMarco, MARCOS, SITUACOES, type Checklist, type Participante, type Preparo, type Situacao } from "./preparo-tipos";
export * from "./preparo-tipos";

export type AudienciaPreparo = {
  aud: Audiencia;
  dia: string;
  prep: Preparo;
  diasFaltam: number;
  /** Não pronta e (a 7 dias ou menos, ou com marco atrasado). */
  alerta: boolean;
  crime: boolean;
  /** Marcos que vencem hoje ou estão atrasados (para a Minha mesa). */
  marcosAgora: { d: number; alerta: string; data: string; atraso: boolean }[];
};

const ehAudiencia = (a: Audiencia) => a.tipo === "crime" || a.tipo === "civel" || a.tipo === "audiencia";

function vazio(id: string, crime = false): Preparo {
  return { id, responsavel: "", situacao: "pendente", check: checklistVazio(crime), participantes: [], obs: "", atualizadoEm: "", atualizadoPor: "", historico: [] };
}

/** Lê a checklist gravada; a do formato antigo (8 itens) não é aproveitada. */
function lerCheck(s: string | undefined): Checklist | null {
  const c = json<Partial<Checklist> | null>(s, null);
  if (!c || c.v !== 2) return null;
  return { v: 2, perfil: Array.isArray(c.perfil) ? c.perfil : [], m: c.m && typeof c.m === "object" ? c.m : {}, log: Array.isArray(c.log) ? c.log : [] };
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
  } catch (e) {
    return new Map(soSeNaoExiste(e)); // aba criada no primeiro registro
  }
  const m = new Map<string, Preparo>();
  for (const r of rows) {
    if (!r[0]) continue;
    m.set(r[0], {
      id: r[0],
      responsavel: r[4] || "",
      situacao: ((r[6] || "") in SITUACOES ? r[6] : "pendente") as Situacao,
      check: lerCheck(r[7]) || checklistVazio(),
      semCheck: !lerCheck(r[7]),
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

const ehCrime = (a: Audiencia) => a.tipo === "crime";

/** Setor do usuário na ficha (Pessoas). */
export async function setorDe(email: string, nome: string): Promise<string> {
  try {
    const { getFichas } = await import("./pessoas");
    const fichas = await getFichas();
    const e = email.toLowerCase();
    const f = fichas.find((x) => x.email === e) || fichas.find((x) => x.nome === nome);
    return f?.setor || "";
  } catch {
    return "";
  }
}
/** A tarefa é do setor do usuário? "Secretaria" vale a Secretaria única ou, onde houver duas, a Cível ou a Criminal, conforme a audiência. */
export const doSetor = (setor: string, tarefa: string, crime: boolean) =>
  tarefa === "Gabinete"
    ? /^gabinete$/i.test(setor)
    : /^secretaria$/i.test(setor) || (crime ? /secretaria criminal/i.test(setor) : /secretaria c[ií]vel/i.test(setor));

/** Preparo de uma audiência, lido agora da planilha (para gravar sem perder o que outro marcou). */
export async function lerPreparoUm(id: string, crime = false): Promise<Preparo> {
  const p = (await lerPreparos()).get(id);
  if (!p) return vazio(id, crime);
  if (p.semCheck && crime) p.check = checklistVazio(true);
  return p;
}

/** Audiências da unidade dos próximos 60 dias, com o preparo de cada uma. */
export async function getAudienciasPreparo(): Promise<{ lista: AudienciaPreparo[]; exemplo: boolean } | null> {
  const hoje = ymd();
  const [pauta, preps] = await Promise.all([getPauta(hoje, DIAS_ANTES + 1), lerPreparos()]);
  const agora = Date.now();
  const lista: AudienciaPreparo[] = [];
  for (const d of pauta.dias) {
    for (const a of d.audiencias) {
      if (!ehAudiencia(a) || a.end.getTime() < agora) continue;
      const crime = ehCrime(a);
      const prep = preps.get(a.id) || vazio(a.id, crime);
      if (prep.semCheck && crime) prep.check = checklistVazio(true);
      const diasFaltam = Math.round((Date.parse(d.ymd + "T12:00:00-03:00") - Date.parse(hoje + "T12:00:00-03:00")) / 86400000);
      const pronta = prep.situacao === "pronta";
      const marcosAgora = pronta
        ? []
        : MARCOS.filter((m) => !m.pronta)
            .map((m) => ({ m, e: estadoMarco(prep.check, pronta, d.ymd, hoje, m) }))
            .filter((x) => x.e === "hoje" || x.e === "atraso")
            .map(({ m, e }) => ({ d: m.d, alerta: m.alerta, data: d.ymd, atraso: e === "atraso" }));
      const alerta = !pronta && (diasFaltam <= DIAS_ALERTA || marcosAgora.some((x) => x.atraso));
      lista.push({ aud: a, dia: d.ymd, prep, diasFaltam, alerta, crime, marcosAgora });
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
    marcosHoje: lista.reduce((n, x) => n + x.marcosAgora.filter((m) => !m.atraso).length, 0),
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
  itens?: Checklist;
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
      Object.assign(p, { situacao: d.situacao || p.situacao, check: d.itens || p.check, participantes: d.participantes || [], obs: d.obs || "", semCheck: false });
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
