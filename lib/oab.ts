import "server-only";
import { TZ, config, demoMode, googleConfigured } from "./config";
import { lerItens, postarFormulario, type Item } from "./formulario";
import { readSheet } from "./google";
import { chamar } from "./despachos";
import { monthName, parseBrDate } from "./datas";

/** Prioridades da OAB: envio pelos advogados do dia 1 ao dia 9 de cada mês. */

/** Só advogados cadastrados (aba "Advogados" da planilha do mural, coluna A = e-mail) indicam prioridades. */
export async function advogadoCadastrado(email: string | null | undefined): Promise<boolean> {
  if (!email) return false;
  if (demoMode) return process.env.OAB_DEMO_SEM_CADASTRO !== "1"; // demonstração: OAB_DEMO_SEM_CADASTRO=1 mostra a visão de quem não é cadastrado
  if (!googleConfigured || !config.sheetMuralId) return false;
  const rows = await readSheet(config.sheetMuralId, "Advogados!A2:A2000", 120).catch(() => []);
  const e = email.trim().toLowerCase();
  return rows.some((r) => String(r[0] || "").trim().toLowerCase() === e);
}

export const DIA_FINAL = 9;

export function janela(agora: Date = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric" })
      .formatToParts(agora)
      .map((x) => [x.type, Number(x.value)]),
  ) as { year: number; month: number; day: number };
  const proximo = p.month === 12 ? 1 : p.month + 1;
  return {
    aberto: p.day >= 1 && p.day <= DIA_FINAL,
    dia: p.day,
    mes: p.month,
    ano: p.year,
    mesNome: monthName(p.month),
    fechaEm: `${DIA_FINAL} de ${monthName(p.month)}`,
    reabreEm: `1º de ${monthName(proximo)}`,
    diasRestantes: Math.max(0, DIA_FINAL - p.day),
  };
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export type CamposProcesso = { numero?: Item; justificativa?: Item; urgencia?: Item; legal?: Item; outro?: Item };
export type EstruturaOAB = { nome?: Item; oab?: Item; email?: Item; processos: CamposProcesso[] };

/** Reconhece as perguntas do formulário da OAB pelo título. */
export function mapearOAB(itens: Item[]): EstruturaOAB {
  const est: EstruturaOAB = { processos: [{}, {}, {}] };
  let ultimo = -1;
  for (const it of itens) {
    const t = norm(it.titulo);
    const n = Number((t.match(/(?:prioritario|prioridade|processo)\s*(\d)/) || [])[1]) - 1;
    if (t.includes("e-mail") || t.includes("email")) est.email = it;
    else if (t.includes("nome")) est.nome = it;
    else if (t.includes("oab")) est.oab = it;
    else if (t.includes("especifique")) {
      if (ultimo >= 0 && !est.processos[ultimo].outro) est.processos[ultimo].outro = it;
    } else if (n >= 0 && n < 3) {
      const pr = est.processos[n];
      if (t.includes("urgencia")) pr.urgencia = it;
      else if (t.includes("justificativa")) pr.justificativa = it;
      else if (t.includes("prioridades legais") || t.includes("trata-se")) {
        pr.legal = it;
        ultimo = n;
      } else if (t.includes("numero")) pr.numero = it;
    }
  }
  return est;
}

export async function lerFormularioOAB() {
  if (!config.oabFormUrl) return null;
  const itens = await lerItens(config.oabFormUrl);
  if (!itens) return null;
  const est = mapearOAB(itens);
  return est.nome && est.oab && est.processos[0].numero ? est : null;
}

export type ProcessoEnviado = { numero: string; justificativa: string; urgencia: string; legais: string[]; outro: string; responsavel: string };
export type EnvioOAB = { nome: string; oab: string; email: string; processos: ProcessoEnviado[] };

export async function enviarOAB(est: EstruturaOAB, e: EnvioOAB) {
  const corpo = new URLSearchParams();
  const pôr = (q: Item | undefined, v: string | string[]) => {
    if (!q) return;
    for (const x of Array.isArray(v) ? v : [v]) if (x) corpo.append(`entry.${q.entrada}`, x);
  };
  pôr(est.nome, e.nome);
  pôr(est.oab, e.oab);
  pôr(est.email, e.email);
  e.processos.forEach((p, i) => {
    const q = est.processos[i];
    if (!q || !p.numero) return;
    pôr(q.numero, p.numero);
    pôr(q.justificativa, p.responsavel ? `[${p.responsavel}] ${p.justificativa}` : p.justificativa);
    pôr(q.urgencia, p.urgencia);
    pôr(q.legal, p.legais);
    pôr(q.outro, p.outro);
  });
  return postarFormulario(config.oabFormUrl, corpo);
}

/** Sem formulário do Google: grava a indicação direto na aba "Respostas" pelo Apps Script. */
export async function gravarOAB(e: EnvioOAB): Promise<boolean> {
  const r = await chamar<{ ok?: boolean; erro?: string }>({
    acao: "oab",
    nome: e.nome,
    oab: e.oab,
    email: e.email,
    processos: e.processos.map((p) => ({
      numero: p.numero,
      justificativa: p.responsavel ? `[${p.responsavel}] ${p.justificativa}` : p.justificativa,
      urgencia: p.urgencia,
      legais: p.legais.join(", "),
      outro: p.outro,
    })),
  });
  return Boolean(r?.ok);
}

/* ------------------------------ painel da equipe ------------------------------ */

export type Prioridade = {
  recebido: string; // dd/mm/aaaa hh:mm
  ymd: string;
  advogado: string;
  oab: string;
  email: string;
  ordem: number;
  numero: string;
  justificativa: string;
  urgencia: number;
  legais: string[];
  /** Quem o advogado indicou que precisa agir: "Gabinete" ou "Secretaria" (vem no início da justificativa). */
  responsavel: "Gabinete" | "Secretaria" | "";
};

const EXEMPLO: Prioridade[] = [
  { recebido: "02/12/2026 10:14", ymd: "2026-12-02", advogado: "Advogada Exemplo", oab: "MG 123.456", email: "exemplo@gmail.com", ordem: 1, numero: "5001234-11.2025.8.13.0000", justificativa: "Pedido de tutela de saúde sem apreciação há 40 dias.", urgencia: 5, legais: ["Doenças Graves"], responsavel: "Gabinete" },
  { recebido: "03/12/2026 16:40", ymd: "2026-12-03", advogado: "Advogado Exemplo", oab: "MG 98.765", email: "exemplo2@gmail.com", ordem: 1, numero: "5004321-22.2024.8.13.0000", justificativa: "Alvará expedido aguardando assinatura.", urgencia: 3, legais: ["Idoso"], responsavel: "Secretaria" },
];

/** "[Gabinete] texto" → responsavel + justificativa limpa. */
export function separarResponsavel(t: string): { justificativa: string; responsavel: "Gabinete" | "Secretaria" | "" } {
  const m = t.match(/^\[(Gabinete|Secretaria)\]\s*/i);
  if (!m) return { justificativa: t, responsavel: "" };
  return { justificativa: t.slice(m[0].length), responsavel: m[1][0].toUpperCase() === "G" ? "Gabinete" : "Secretaria" };
}

/** Lê as respostas e devolve um processo por linha, do mês pedido (aaaa-mm). */
export async function getPrioridades(mes: string): Promise<{ itens: Prioridade[]; exemplo: boolean; meses: string[] }> {
  if (!googleConfigured || !config.sheetOabId) return { itens: EXEMPLO, exemplo: true, meses: [mes] };
  const linhas = await readSheet(config.sheetOabId, "Respostas!A1:Z3000", 120);
  const [cab = [], ...dados] = linhas;
  const h = cab.map((c) => norm(c || ""));
  const col = (f: (t: string) => boolean) => h.findIndex(f);
  const iData = 0;
  const iNome = col((t) => t.includes("nome"));
  const iOab = col((t) => t.includes("oab") && !t.includes("nome"));
  const iEmail = col((t) => t.includes("e-mail") || t.includes("email"));
  const grupos = [1, 2, 3].map((n) => {
    const re = new RegExp(`(prioritario|prioridade|processo)\\s*${n}\\b`);
    const deste = (f: (t: string) => boolean) => col((t) => re.test(t) && f(t));
    const iLegal = deste((t) => t.includes("trata-se") || t.includes("prioridades legais"));
    return {
      n,
      numero: deste((t) => t.includes("numero") && !t.includes("urgencia")),
      just: deste((t) => t.includes("justificativa")),
      urg: deste((t) => t.includes("urgencia")),
      legal: iLegal,
      outro: iLegal >= 0 && h[iLegal + 1]?.includes("especifique") ? iLegal + 1 : -1,
    };
  });

  const todos: Prioridade[] = [];
  const meses = new Set<string>([mes]);
  for (const r of dados) {
    const bruto = (r[iData] || "").trim();
    const ymd = parseBrDate(bruto);
    if (!ymd) continue;
    meses.add(ymd.slice(0, 7));
    if (ymd.slice(0, 7) !== mes) continue;
    for (const g of grupos) {
      const numero = (r[g.numero] || "").trim();
      if (!numero) continue;
      const legais = (r[g.legal] || "").split(/,\s*/).filter(Boolean).filter((x) => x !== "Outro");
      const outro = g.outro >= 0 ? (r[g.outro] || "").trim() : "";
      if (outro) legais.push(outro);
      todos.push({
        recebido: bruto.slice(0, 16),
        ymd,
        advogado: (r[iNome] || "").trim(),
        oab: (r[iOab] || "").trim(),
        email: iEmail >= 0 ? (r[iEmail] || "").trim() : "",
        ordem: g.n,
        numero,
        ...separarResponsavel((r[g.just] || "").trim()),
        urgencia: Number((r[g.urg] || "").trim()) || 0,
        legais,
      });
    }
  }
  todos.sort((a, b) => b.urgencia - a.urgencia || Number(b.legais.length > 0) - Number(a.legais.length > 0) || a.ymd.localeCompare(b.ymd));
  return { itens: todos, exemplo: false, meses: [...meses].sort().reverse() };
}


/* ------------------------------ meus pedidos (área do advogado) ------------------------------ */

/** O que o advogado vê sobre cada pedido seu: só a situação, sem os dados internos da equipe. */
export type MeuPedido = {
  processo: string;
  quando: string; // dd/mm/aaaa
  tipo: "mensal" | "avulso";
  situacao: "fila" | "apreciacao" | "concluido" | "sem_prioridade" | "ordem_prioridades";
  /** Só nos pedidos de prioridade legal (feitos na tela de despacho): o motivo que o advogado escreveu e o despacho junto, se houve. */
  motivo?: string;
  categoria?: string;
  despacho?: string;
};

export const SITUACAO_OAB: Record<MeuPedido["situacao"], string> = {
  fila: "Na fila",
  apreciacao: "Em apreciação",
  concluido: "Concluído",
  sem_prioridade: "Sem prioridade legal",
  ordem_prioridades: "Na ordem das prioridades",
};

const mapaSituacao = (s: string): MeuPedido["situacao"] =>
  s === "finalizado" ? "concluido" : s === "sem_prioridade" ? "sem_prioridade" : s === "ordem_prioridades" ? "ordem_prioridades" : s === "andamento" || s === "urgencia" ? "apreciacao" : "fila";

/** Pedidos de prioridade do advogado logado (indicações do mês e pedidos avulsos), últimos 2 meses. */
export async function meusPedidos(email: string): Promise<MeuPedido[]> {
  if (demoMode) {
    return [
      { processo: "5001234-11.2025.8.13.0000", quando: "02/12/2026", tipo: "mensal", situacao: "apreciacao" },
      { processo: "5000999-33.2026.8.13.0000", quando: "04/12/2026", tipo: "avulso", situacao: "fila", categoria: "Réu preso", motivo: "Réu preso há 90 dias sem audiência designada.", despacho: "16/12/2026 14:10" },
      { processo: "5004321-22.2024.8.13.0000", quando: "03/11/2026", tipo: "mensal", situacao: "concluido" },
      { processo: "5003579-10.2025.8.13.0000", quando: "10/11/2026", tipo: "avulso", situacao: "ordem_prioridades", categoria: "Parte com 60 anos ou mais", motivo: "Autora idosa aguarda a sentença." },
      { processo: "5002468-44.2026.8.13.0000", quando: "05/11/2026", tipo: "avulso", situacao: "sem_prioridade", categoria: "Outra", motivo: "Cliente aguarda a sentença há oito meses." },
    ];
  }
  const e = (email || "").trim().toLowerCase();
  if (!e || !googleConfigured) return [];
  const { getTarefas, chaveMensal, chaveAvulsa, tarefaDe } = await import("./tarefas");
  const { pedidosAvulsos } = await import("./despachos");
  const agora = new Date();
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const mesAtual = ym(agora);
  const anterior = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
  const meses = [mesAtual, ym(anterior)];
  const tarefas = await getTarefas().catch(() => new Map());
  const out: MeuPedido[] = [];
  for (const mes of meses) {
    const [{ itens }, avulsos] = await Promise.all([
      getPrioridades(mes).catch(() => ({ itens: [] as Prioridade[], exemplo: false, meses: [] as string[] })),
      pedidosAvulsos(mes).catch(() => []),
    ]);
    for (const p of itens) {
      if ((p.email || "").trim().toLowerCase() !== e) continue;
      const t = tarefaDe(tarefas, chaveMensal(mes, p.numero, p.email || p.oab || p.advogado));
      out.push({ processo: p.numero, quando: p.recebido.slice(0, 10), tipo: "mensal", situacao: mapaSituacao(t.situacao) });
    }
    for (const a of avulsos) {
      if ((a.email || "").trim().toLowerCase() !== e) continue;
      const t = tarefaDe(tarefas, chaveAvulsa(a.recebido, a.processo));
      out.push({ processo: a.processo, quando: a.recebido.slice(0, 10), tipo: "avulso", situacao: mapaSituacao(t.situacao), motivo: a.motivo.replace(/^\[[^\]]*\]\s*/, "").slice(0, 200), categoria: (a.motivo.match(/^\[([^\]]*)\]/)?.[1] || "").replace(/\s*\(.*$/, ""), despacho: a.despacho && a.despacho !== "não" ? a.despacho : "" });
    }
  }
  return out;
}
