import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet, soSeNaoExiste } from "./google";
import { chamar } from "./despachos";
import { addDays, ymd } from "./datas";

/**
 * Compromissos institucionais do juiz, registrados pela equipe.
 * Ficam na aba "Compromissos" da planilha do mural; quem grava é o Apps Script.
 * Compromisso com horário vira evento na agenda do gabinete (e, por ela, entra na Pauta).
 */

export const TIPOS_COMP = {
  turma: "Sessão da Turma Recursal",
  despacho: "Despacho por telefone",
  visita: "Visita",
  externo: "Compromisso externo",
  reuniao: "Reunião",
  outro: "Outro",
} as const;
export type TipoComp = keyof typeof TIPOS_COMP;

export const SITUACOES_COMP = { aberto: "Aberto", concluido: "Cumprido", cancelado: "Cancelado" } as const;
export type SituacaoComp = keyof typeof SITUACOES_COMP;

export type Compromisso = {
  id: string;
  tipo: TipoComp;
  titulo: string;
  data: string; // aaaa-mm-dd
  inicio: string; // hh:mm ou ""
  fim: string;
  local: string;
  providencia: string;
  processo: string;
  por: string;
  em: string;
  situacao: SituacaoComp;
  naAgenda: boolean;
  alteradoPor: string;
  alteradoEm: string;
  email: string;
};

const memoria: Compromisso[] = [];
let semeado = false;
function exemplo(): Compromisso[] {
  if (!semeado) {
    semeado = true;
    const h = ymd();
    const base = { local: "", processo: "", em: "", alteradoPor: "", alteradoEm: "", email: "demo@local", situacao: "aberto" as SituacaoComp };
    memoria.push(
      { ...base, id: "ex1", tipo: "turma", titulo: "Sessão da Turma Recursal", data: addDays(h, 3), inicio: "09:00", fim: "12:00", local: "Sala virtual da Turma", providencia: "Conferir os votos da pauta na véspera", por: "Chefe de Secretaria (exemplo)", naAgenda: true },
      { ...base, id: "ex2", tipo: "despacho", titulo: "Dr. Fulano (OAB 12.345) – pedido de liminar", data: addDays(h, 1), inicio: "14:30", fim: "14:40", local: "Telefone (31) 99999-0000", providencia: "Separar os autos antes do horário", processo: "5000123-45.2026.8.13.0000", por: "Assessor(a) (exemplo)", naAgenda: true },
      { ...base, id: "ex3", tipo: "externo", titulo: "Entregar relatório da correição", data: addDays(h, 6), inicio: "", fim: "", providencia: "Revisar o relatório até a véspera", por: "Servidora (exemplo)", naAgenda: false },
    );
  }
  return memoria;
}

const hora = (s: string) => (/^\d{1,2}:\d{2}/.test(s.trim()) ? s.trim().slice(0, 5).padStart(5, "0") : "");

export async function getCompromissos(): Promise<Compromisso[]> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) return [...exemplo()];
  let rows: string[][] = [];
  try {
    rows = await readSheet(config.sheetMuralId, "Compromissos!A2:P2000", 0);
  } catch (e) {
    return soSeNaoExiste(e); // aba ainda não criada
  }
  return rows
    .filter((r) => r[0] && r[3])
    .map((r) => ({
      id: r[0].trim(),
      tipo: (r[1] in TIPOS_COMP ? r[1] : "outro") as TipoComp,
      titulo: r[2] || "",
      data: r[3].trim().slice(0, 10),
      inicio: hora(r[4] || ""),
      fim: hora(r[5] || ""),
      local: r[6] || "",
      providencia: r[7] || "",
      processo: r[8] || "",
      por: r[9] || "",
      em: (r[10] || "").slice(0, 16),
      situacao: (r[11] in SITUACOES_COMP ? r[11] : "aberto") as SituacaoComp,
      naAgenda: Boolean((r[12] || "").trim()),
      alteradoPor: r[13] || "",
      alteradoEm: (r[14] || "").slice(0, 16),
      email: (r[15] || "").toLowerCase(),
    }));
}

export function ordenar(c: Compromisso[]) {
  return [...c].sort((a, b) => (a.data + (a.inicio || "99")).localeCompare(b.data + (b.inicio || "99")));
}

/** Abertos de hoje em diante (e abertos atrasados, que ainda pedem providência). */
export function proximos(c: Compromisso[], dias = 365) {
  const lim = addDays(ymd(), dias);
  return ordenar(c.filter((x) => x.situacao === "aberto" && x.data <= lim));
}

export type DadosComp = Omit<Compromisso, "em" | "situacao" | "naAgenda" | "alteradoPor" | "alteradoEm" | "por" | "email">;

/** op: criar | editar | situacao */
export async function gravarCompromisso(
  op: "criar" | "editar" | "situacao",
  d: Partial<DadosComp> & { situacao?: SituacaoComp; por: string; email: string },
): Promise<{ ok?: boolean; erro?: string; agenda?: string }> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    const lista = exemplo();
    const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "");
    if (op === "criar") {
      lista.push({
        id: Math.random().toString(36).slice(2, 10), tipo: d.tipo || "outro", titulo: d.titulo || "", data: d.data || ymd(),
        inicio: d.inicio || "", fim: d.fim || "", local: d.local || "", providencia: d.providencia || "", processo: d.processo || "",
        por: d.por, em: agora, situacao: "aberto", naAgenda: Boolean(d.inicio), alteradoPor: "", alteradoEm: "", email: d.email,
      });
      return { ok: true };
    }
    const c = lista.find((x) => x.id === d.id);
    if (!c) return { erro: "Compromisso não encontrado." };
    if (op === "editar") Object.assign(c, { ...d, naAgenda: Boolean(d.inicio) });
    if (op === "situacao" && d.situacao) c.situacao = d.situacao;
    c.alteradoPor = d.por;
    c.alteradoEm = agora;
    return { ok: true };
  }
  const r = await chamar<{ ok?: boolean; erro?: string; agenda?: string }>({ acao: "compromisso", op, ...d });
  return r || { erro: "Não foi possível salvar agora. Tente de novo em alguns minutos." };
}
