import "server-only";
import { config, googleConfigured } from "./config";
import { curto, getFichas } from "./pessoas";
import { abaNaoExiste, readSheet, type CalEvent } from "./google";
import { addDays, ddmm, hm, parseBrDate, startOfDay, ymd } from "./datas";
import { getAvisos, visiveis } from "./avisos";
import { getCompromissos, TIPOS_COMP } from "./compromissos";

const PROC_RE = /\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/;

/* ---------------------------------- Pauta ---------------------------------- */

export type TipoEvento = "crime" | "civel" | "audiencia" | "despacho" | "reuniao" | "outro";
export type Audiencia = { id: string; start: Date; end: Date; title: string; proc?: string; tipo: TipoEvento };

export const TIPOS: Record<TipoEvento, string> = {
  crime: "Audiência criminal",
  civel: "Audiência cível",
  audiencia: "Audiência (sem área na agenda)",
  despacho: "Despacho com advogado",
  reuniao: "Reunião",
  outro: "Outros compromissos",
};

function tipoDe(t: string): TipoEvento {
  const s = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/^despacho/.test(s)) return "despacho";
  if (/reuni|encontro|palestra|visita|curso|sessao|turma recursal|compromisso externo/.test(s)) return "reuniao";
  if (/crim|anpp|custodia|juri|penal|infrac|viol/.test(s) && !/reuni/.test(s)) return "crime";
  if (/civ|famil|concilia|cejusc|inventario|alimentos/.test(s)) return "civel";
  if (/audien|aij|oitiva|instrucao|justificacao/.test(s)) return "audiencia";
  return "outro";
}
export type DiaPauta = { ymd: string; rotulos: string[]; audiencias: Audiencia[] };

function toAudiencia(e: CalEvent): Audiencia {
  const summary = (e.summary || "Sem título").trim();
  const proc = summary.match(PROC_RE)?.[0];
  let title = proc ? summary.replace(proc, "") : summary;
  title = title.replace(/^[\s\-–—:|/]+|[\s\-–—:|/]+$/g, "").replace(/\s{2,}/g, " ");
  title = tidyTitle(title || "Audiência");
  return { id: e.id, start: new Date(e.start.dateTime!), end: new Date(e.end.dateTime!), title, proc, tipo: tipoDe(summary) };
}

/** "AIJ CRIME" -> "AIJ criminal"; mantém siglas. */
function tidyTitle(t: string) {
  const map: Record<string, string> = { CRIME: "criminal", CRIMINAL: "criminal", "CÍVEL": "cível", CIVEL: "cível" };
  return t
    .split(/\s+/)
    .map((w, i) => {
      const up = w.toUpperCase();
      if (map[up]) return map[up];
      if (/^[A-ZÀ-Ú]{2,4}$/.test(w)) return w; // AIJ, ANPP, MP
      if (w === up && w.length > 4) return i === 0 ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase();
      return w;
    })
    .join(" ");
}

function rotulo(s: string) {
  const t = s.trim();
  if (t !== t.toUpperCase()) return t;
  const low = t.toLowerCase();
  return low.charAt(0).toUpperCase() + low.slice(1);
}

export async function getPauta(fromYmd: string, days: number): Promise<{ dias: DiaPauta[]; exemplo: boolean }> {
  const r = await getPautaAgenda(fromYmd, days);
  // Compromissos institucionais: os sem horário entram como etiqueta do dia;
  // os com horário já vêm da agenda (só entram daqui se o evento não foi criado).
  try {
    const comps = await getCompromissos();
    for (const c of comps) {
      if (c.situacao !== "aberto") continue;
      const d = r.dias.find((x) => x.ymd === c.data);
      if (!d) continue;
      if (!c.inicio) d.rotulos.push(`${TIPOS_COMP[c.tipo]}: ${c.titulo}`);
      else if (!c.naAgenda || r.exemplo) {
        const start = new Date(`${c.data}T${c.inicio}:00-03:00`);
        const end = c.fim ? new Date(`${c.data}T${c.fim}:00-03:00`) : new Date(start.getTime() + 3600000);
        const tipo: TipoEvento = c.tipo === "despacho" ? "despacho" : c.tipo === "outro" ? "outro" : "reuniao";
        const titulo = c.tipo === "despacho" ? `Despacho por telefone – ${c.titulo}` : `${TIPOS_COMP[c.tipo]} – ${c.titulo}`;
        d.audiencias.push({ id: "c-" + c.id, start, end, title: titulo, proc: c.processo || undefined, tipo });
        d.audiencias.sort((a, b) => a.start.getTime() - b.start.getTime());
      }
    }
  } catch {
    /* sem compromissos: segue só a agenda */
  }
  return r;
}

async function getPautaAgenda(fromYmd: string, days: number): Promise<{ dias: DiaPauta[]; exemplo: boolean }> {
  const keys = Array.from({ length: days }, (_, i) => addDays(fromYmd, i));
  const dias: DiaPauta[] = keys.map((k) => ({ ymd: k, rotulos: [], audiencias: [] }));
  if (!googleConfigured || !config.sheetMuralId) return { dias: exemploPauta(dias), exemplo: true };

  // A pauta vem da aba "Pauta" da planilha do mural, copiada da agenda do gabinete
  // a cada 15 min pelo Apps Script (copiarPauta). Colunas: Início, Fim, Dia inteiro?, Título, ID.
  const rows = await readSheet(config.sheetMuralId, "Pauta!A2:E1000", 120);
  const events: CalEvent[] = rows
    .filter((r) => r[0] && r[1])
    .map((r) => {
      const allDay = /^sim$/i.test((r[2] || "").trim());
      return allDay
        ? { id: r[4] || r[0] + r[3], summary: r[3], start: { date: r[0].slice(0, 10) }, end: { date: r[1].slice(0, 10) } }
        : { id: (r[4] || "") + r[0], summary: r[3], start: { dateTime: r[0] }, end: { dateTime: r[1] } };
    });
  const last = keys[keys.length - 1];
  for (const e of events) {
    if (e.start.date) {
      const fim = addDays(e.end.date!, -1);
      for (const d of dias) if (d.ymd >= e.start.date && d.ymd <= fim && e.summary) d.rotulos.push(rotulo(e.summary));
    } else if (e.start.dateTime) {
      const a = toAudiencia(e);
      const k = ymd(a.start);
      if (k >= fromYmd && k <= last) dias.find((d) => d.ymd === k)?.audiencias.push(a);
    }
  }
  for (const d of dias) d.audiencias.sort((a, b) => a.start.getTime() - b.start.getTime());
  return { dias, exemplo: false };
}

function exemploPauta(dias: DiaPauta[]) {
  const at = (k: string, h: string) => new Date(`${k}T${h}:00-03:00`);
  return dias.map((d, i) => {
    const wd = startOfDay(d.ymd).getUTCDay(); // 0 dom
    if (wd === 0 || wd === 6) return d;
    const k = d.ymd;
    const crim = i % 2 === 0;
    const slots = crim
      ? [["13:30", "15:00"], ["15:00", "15:45"], ["15:45", "16:30"], ["16:30", "18:00"]]
      : [["09:00", "10:00"], ["10:00", "11:00"], ["13:30", "14:30"]];
    return {
      ...d,
      rotulos: [crim ? "Criminal" : "Cível com MP"],
      audiencias: [
        ...(crim
          ? [{ id: `${k}-r`, start: at(k, "14:00"), end: at(k, "15:00"), title: "Reunião da rede de proteção (MP)", tipo: "reuniao" as TipoEvento }]
          : []),
        ...slots.map(([s, e], j) => ({
        id: `${k}-${j}`,
        start: at(k, s),
        end: at(k, e),
        title: crim ? "AIJ criminal" : "AIJ cível",
        tipo: (crim ? "crime" : "civel") as TipoEvento,
        proc: `000${1000 + j * 37 + i}-0${j}.2026.8.13.0000`,
      })),
      ].sort((a, b) => a.start.getTime() - b.start.getTime()),
    };
  });
}

/* ------------------------------ Fila de assinaturas ------------------------------ */

export type Cor = "urgente" | "hoje" | "normal";
export type Pedido = {
  recebido: string;
  urgencia: string;
  cor: Cor;
  sistema: string;
  processo: string;
  ato: string;
  servidor: string;
  obs: string;
  prioridade: number;
};

export function limpaUrgencia(u: string) {
  return u.replace(/^[^\p{L}]+/u, "").trim();
}

export function corDe(u: string): { cor: Cor; prioridade: number } {
  const s = u.toLowerCase();
  if (s.includes("preso") || s.includes("alvar")) return { cor: "urgente", prioridade: 1 };
  if (s.includes("liminar") || s.includes("tutela")) return { cor: "urgente", prioridade: 2 };
  if (s.includes("prazo")) return { cor: "hoje", prioridade: 3 };
  if (s.includes("audi")) return { cor: "normal", prioridade: 4 };
  return { cor: "normal", prioridade: 5 };
}

export async function getFila(revalidate = 60): Promise<{ pedidos: Pedido[]; exemplo: boolean }> {
  if (!googleConfigured || !config.sheetAssinaturasId) return { pedidos: exemploFila(), exemplo: true };
  const rows = await readSheet(config.sheetAssinaturasId, "Pendentes!A2:H500", revalidate);
  const pedidos = rows
    .filter((r) => r.some((c) => c && c.trim()))
    .filter((r) => !/^(sim|true|verdadeiro)$/i.test((r[7] || "").trim()))
    .map((r) => {
      const u = r[1] || "Normal";
      return {
        recebido: r[0] || "",
        urgencia: limpaUrgencia(u),
        ...corDe(u),
        sistema: r[2] || "",
        processo: r[3] || "",
        ato: r[4] || "",
        servidor: r[5] || "",
        obs: r[6] || "",
      };
    })
    .sort((a, b) => a.prioridade - b.prioridade);
  return { pedidos, exemplo: false };
}

function exemploFila(): Pedido[] {
  const p = (ato: string, u: string, sistema: string, servidor: string, n: number): Pedido => ({
    recebido: "03/12/2026 09:1" + n,
    urgencia: u,
    ...corDe(u),
    sistema,
    processo: `000${2200 + n * 11}-1${n}.2026.8.13.0000`,
    ato,
    servidor,
    obs: "",
  });
  return [
    p("Alvará de soltura", "Réu preso / alvará de soltura", "PJe", "Servidor A", 1),
    p("Decisão liminar", "Liminar / tutela de urgência", "eproc", "Servidor B", 2),
    p("Mandado de intimação", "Prazo vence hoje", "eproc", "Servidor C", 3),
    p("Ofício", "Audiência próxima", "SEEU", "Servidor A", 4),
    p("Certidão", "Normal", "eproc", "Servidor D", 5),
  ];
}

/* ---------------------------------- Mural ---------------------------------- */

export type Aviso = { id?: string; data: string; titulo: string; texto: string; categoria?: string; validade?: string };
export type Aniversario = { nome: string; dia: number; mes: number; setor: string };
export type Ferias = { nome: string; inicio: string; fim: string; substituto: string; obs: string };
export type Mural = {
  /** A lista de férias não pôde ser lida agora. */
  faltaFerias?: boolean; avisos: Aviso[]; aniversarios: Aniversario[]; ferias: Ferias[]; exemplo: boolean };

export async function getMural(): Promise<Mural> {
  if (!googleConfigured || !config.sheetMuralId) {
    const ex = exemploMural();
    const av = visiveis(await getAvisos());
    return { ...ex, avisos: av.map((a) => ({ id: a.id, data: a.data, titulo: a.titulo, texto: a.texto, categoria: a.categoria, validade: a.validade })) };
  }
  const [av, an, fe] = await Promise.all([
    getAvisos().catch(() => []),
    readSheet(config.sheetMuralId, "Aniversariantes!A2:D300").catch(() => []),
    readSheet(config.sheetMuralId, "Férias!A2:E300").catch((e) => (abaNaoExiste(e) ? [] : null)),
  ]);
  const avisos = visiveis(av).map((a) => ({ id: a.id, data: a.data, titulo: a.titulo, texto: a.texto, categoria: a.categoria, validade: a.validade }));
  // Aniversários: da ficha (aba Equipe); enquanto ela estiver vazia, da aba antiga Aniversariantes.
  const daFicha = (await getFichas().catch(() => []))
    .filter((f) => !f.naoExibir && f.dia >= 1 && f.dia <= 31 && f.mes >= 1 && f.mes <= 12)
    .map((f) => ({ nome: curto(f), dia: f.dia, mes: f.mes, setor: f.cargo }));
  const aniversarios = daFicha.length
    ? daFicha
    : an
        .map((r) => ({ nome: (r[0] || "").trim(), dia: Number(r[1]), mes: Number(r[2]), setor: (r[3] || "").trim() }))
        .filter((a) => a.nome && a.dia >= 1 && a.dia <= 31 && a.mes >= 1 && a.mes <= 12);
  const ferias = (fe || [])
    .map((r) => ({
      nome: (r[0] || "").trim(),
      inicio: parseBrDate(r[1]) || "",
      fim: parseBrDate(r[2]) || "",
      substituto: (r[3] || "").trim(),
      obs: (r[4] || "").trim(),
    }))
    .filter((f) => f.nome && f.inicio && f.fim);
  return { avisos, aniversarios, ferias, faltaFerias: !fe, exemplo: false };
}

function exemploMural(): Mural {
  const hoje = ymd();
  const [, m, d] = hoje.split("-").map(Number);
  return {
    exemplo: true,
    avisos: [
      { data: hoje, titulo: "Pedidos de assinatura só pelo portal", texto: "O pedido urgente avisa o juiz na hora. Pedidos por mensagem não entram na fila." },
      { data: hoje, titulo: "Orientações do juízo publicadas", texto: "O que a secretaria faz por ato ordinatório e o que vai concluso, no crime e no cível." },
    ],
    aniversarios: [
      { nome: "Servidora E", dia: d, mes: m, setor: "Secretaria" },
      { nome: "Servidor F", dia: Math.min(d + 9, 28), mes: m, setor: "Gabinete" },
    ],
    ferias: [
      { nome: "Servidor G", inicio: addDays(hoje, -5), fim: addDays(hoje, 6), substituto: "Servidora H", obs: "" },
      { nome: "Servidora I", inicio: addDays(hoje, 20), fim: addDays(hoje, 39), substituto: "Servidor J", obs: "" },
    ],
  };
}

export function quemEstaFora(ferias: Ferias[], hoje = ymd()) {
  const limite = addDays(hoje, 60);
  const agora = ferias.filter((f) => f.inicio <= hoje && f.fim >= hoje).sort((a, b) => a.fim.localeCompare(b.fim));
  const proximas = ferias
    .filter((f) => f.inicio > hoje && f.inicio <= limite)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  return { agora, proximas };
}

export { ddmm, hm };

/** Assinado pelo juiz: o pedido que saiu da fila, com a hora em que foi marcado como assinado. */
export type Assinado = { assinadoEm: string; chave: string; dia: string; hora: string; sistema: string; processo: string; ato: string; servidor: string; urgencia: string };

/**
 * Janela "Assinadas por você" (14/12/2026): lê a aba Assinados e devolve os dos últimos `dias`
 * dias, do mais recente para o mais antigo.
 */
export async function getAssinados(dias = 7, revalidate = 60): Promise<Assinado[]> {
  const ate = (s: string) => {
    const m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/);
    return m ? { chave: `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")} ${m[4].padStart(2, "0")}:${m[5]}`, dia: `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`, hora: `${m[4].padStart(2, "0")}:${m[5]}` } : null;
  };
  let rows: string[][];
  if (!googleConfigured || !config.sheetAssinaturasId) {
    const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const ontem = new Date(Date.now() - 86400000).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
    rows = [
      [`${hoje} 15:39`, "Normal", "eproc", "1001955-85.2026.8.13.0000", "Decisão", "Servidor A", "", `${hoje} 21:26`],
      [`${hoje} 16:09`, "Prazo vence hoje", "PJe", "5001760-32.2026.8.13.0000", "Decisão", "Servidor B", "", `${hoje} 21:20`],
      [`${hoje} 17:20`, "🔴 Réu preso / alvará de soltura", "PJe", "5001235-50.2026.8.13.0000", "Alvará de soltura", "Servidor B", "", `${hoje} 21:18`],
      [`${ontem} 10:02`, "Normal", "eproc", "1001584-24.2026.8.13.0000", "Despacho", "Servidor C", "", `${ontem} 18:40`],
    ];
  } else {
    rows = await readSheet(config.sheetAssinaturasId, "Assinados!A2:H5000", revalidate);
  }
  const limite = new Date(Date.now() - (dias - 1) * 86400000).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return rows
    .map((r) => ({ r, t: ate(r[7] || "") }))
    .filter((x) => x.t && x.t.dia >= limite)
    .map(({ r, t }) => ({ assinadoEm: r[7], chave: t!.chave, dia: t!.dia, hora: t!.hora, sistema: r[2] || "", processo: r[3] || "", ato: r[4] || "", servidor: r[5] || "", urgencia: limpaUrgencia(r[1] || "") }))
    .sort((a, b) => b.chave.localeCompare(a.chave));
}
