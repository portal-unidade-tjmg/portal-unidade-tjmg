import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet, soSeNaoExiste } from "./google";
import { chamar } from "./despachos";

/** Acompanhamento interno das prioridades da OAB: setor, responsável e situação de cada processo. */

export const SETORES = ["CEJUSC", "Contadoria", "Secretaria", "Gabinete"] as const;
export type Setor = (typeof SETORES)[number];

export const SITUACOES = {
  pendente: "Pendente",
  andamento: "Em andamento",
  finalizado: "Finalizado",
  /** Analisado e sem prioridade legal: o processo segue a ordem do art. 12 do CPC (14/12/2026). */
  sem_prioridade: "Sem prioridade legal",
  /** Tem prioridade legal, mas sem urgência demonstrada: segue a ordem das demais prioridades (art. 12, § 3º, do CPC) — 15/12/2026. */
  ordem_prioridades: "Na ordem das prioridades legais",
  /** A equipe viu urgência concreta (art. 12, § 2º, IX, do CPC): segue para o juiz; o advogado vê "Em apreciação" (15/12/2026). */
  urgencia: "Urgência concreta",
} as const;
export type Situacao = keyof typeof SITUACOES;
/** Finalizado ou sem prioridade legal: o pedido já foi analisado. */
export const encerrada = (s: string) => s === "finalizado" || s === "sem_prioridade" || s === "ordem_prioridades";

export type Tarefa = {
  chave: string;
  setor: Setor | "";
  responsavel: string;
  situacao: Situacao;
  por: string; // quem fez a última alteração
  em: string; // dd/mm/aaaa hh:mm
  movimentos: number;
};

const ABA = "Tarefas OAB";

/** Chave estável de cada processo indicado. */
export function chaveMensal(mes: string, numero: string, quem: string) {
  return `M|${mes}|${numero.replace(/\D/g, "")}|${quem.trim().toLowerCase()}`;
}
export function chaveAvulsa(recebido: string, processo: string) {
  return `A|${recebido.trim()}|${processo.replace(/\D/g, "")}`;
}

/** Despacho da advocacia já realizado: "finalizado" = encerrado, sem providência pendente (16/12/2026). */
export const chaveDespacho = (id: string) => `D|${id}`;

// Modo demonstração: guarda na memória do servidor.
const demoG = globalThis as unknown as { __tarefasDemo?: string[][] };
const memoria: string[][] = (demoG.__tarefasDemo ??= []);

/** Lê o registro de movimentações (só acrescenta linhas; vale a última de cada processo). */
export async function getTarefas(): Promise<Map<string, Tarefa>> {
  let linhas: string[][] = [];
  if (demoMode || !googleConfigured || !config.sheetMuralId) linhas = memoria;
  else {
    try {
      linhas = await readSheet(config.sheetMuralId, `'${ABA}'!A2:H5000`, 0);
    } catch (e) {
      linhas = soSeNaoExiste(e); // aba ainda não existe: tudo pendente
    }
  }
  const mapa = new Map<string, Tarefa>();
  for (const r of linhas) {
    const chave = (r[0] || "").trim();
    if (!chave) continue;
    const sit = (r[5] || "").trim() as Situacao;
    const antes = mapa.get(chave);
    mapa.set(chave, {
      chave,
      setor: (SETORES as readonly string[]).includes(r[3]) ? (r[3] as Setor) : "",
      responsavel: (r[4] || "").trim(),
      situacao: sit in SITUACOES ? sit : "pendente",
      por: (r[6] || "").trim(),
      em: (r[7] || "").trim().slice(0, 16),
      movimentos: (antes?.movimentos || 0) + 1,
    });
  }
  return mapa;
}

export function tarefaDe(mapa: Map<string, Tarefa>, chave: string): Tarefa {
  return mapa.get(chave) || { chave, setor: "", responsavel: "", situacao: "pendente", por: "", em: "", movimentos: 0 };
}

export type Movimento = {
  chave: string;
  mes: string;
  processo: string;
  setor: string;
  responsavel: string;
  situacao: Situacao;
  por: string;
  /** Atribuição pelo juiz: o robô avisa o responsável por e-mail. */
  avisar?: boolean;
};

export async function registrarMovimento(m: Movimento): Promise<{ ok?: boolean; erro?: string }> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "");
    memoria.push([m.chave, m.mes, m.processo, m.setor, m.responsavel, m.situacao, m.por, agora]);
    return { ok: true };
  }
  // "chave" é o nome do campo da senha do robô; o processo vai como "tarefa".
  const { chave, avisar, ...resto } = m;
  const r = await chamar<{ ok?: boolean; erro?: string }>({ acao: "tarefa", tarefa: chave, ...resto, avisar: avisar ? "1" : "" });
  if (!r) return { erro: "Não foi possível salvar agora. Tente de novo em alguns minutos." };
  return r;
}

/** Nomes da equipe (aba Acessos), para escolher o responsável. */
/** Nomes dos juízes cadastrados (aba Acessos) — destinos possíveis de uma providência. */
export async function nomesJuizes(): Promise<string[]> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) return ["Juiz(a) da unidade"];
  try {
    const rows = await readSheet(config.sheetMuralId, "Acessos!A2:C500", 300);
    const nomes = rows
      .filter((r) => /juiz/i.test(r[2] || "") && !/procurador/i.test(r[2] || "") && !/visitante/i.test(r[2] || ""))
      .map((r) => (r[1] || "").trim())
      .filter(Boolean);
    return [...new Set(nomes)].sort((a, b) => a.localeCompare(b, "pt-BR"));
  } catch {
    return [];
  }
}

export async function nomesEquipe(): Promise<string[]> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    return ["Chefe de Secretaria (exemplo)", "Servidora A (exemplo)", "Servidora B (exemplo)", "Servidor C (exemplo)", "Servidora D (exemplo)"];
  }
  try {
    const rows = await readSheet(config.sheetMuralId, "Acessos!A2:C500", 300);
    const nomes = rows
      .filter((r) => !/juiz|procurador/i.test(r[2] || ""))
      .map((r) => (r[1] || "").trim())
      .filter(Boolean);
    return [...new Set(nomes)].sort((a, b) => a.localeCompare(b, "pt-BR"));
  } catch {
    return [];
  }
}
