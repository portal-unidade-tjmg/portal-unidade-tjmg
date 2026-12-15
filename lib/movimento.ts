import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { separarAssinatura } from "./assinatura-prov";
import { readSheet } from "./google";
import { getPrioridades } from "./oab";
import { separarHipotese } from "./hipoteses";
import { chaveAvulsa, chaveMensal } from "./tarefas";
import { ymd } from "./datas";

/**
 * Movimento do portal (aba da Produtividade): números da OAB (indicações, pedidos avulsos,
 * despachos marcados) e das interações entre os servidores (assinaturas, audiências, providências),
 * lidos dos históricos que o próprio portal grava.
 *
 * Desenho: tudo vira uma lista de PEDIDOS (Item), e cada número do painel é a soma de "marcas"
 * desses pedidos. Assim qualquer número pode ser aberto e mostra exatamente os pedidos que o compõem.
 */

export type MesMov = {
  mes: number;
  oabIndicacoes: number;
  oabAvulsos: number;
  despachos: number;
  despCancelados: number;
  assPedidas: number;
  assAssinadas: number;
  audProntas: number;
  provCriadas: number;
  provCumpridas: number;
  provFinalizadas: number;
};
export type ColMes = Exclude<keyof MesMov, "mes">;

export type PessoaMov = {
  nome: string;
  assPedidas: number;
  audProntas: number;
  provPedidas: number;
  provCumpridas: number;
  oabFinalizadas: number;
  total: number;
};
export type PapelPessoa = Exclude<keyof PessoaMov, "nome" | "total">;

export type AdvMov = { chave: string; nome: string; oab: string; indicacoes: number; avulsos: number; despachos: number; total: number };

export type TipoItem = "Indicação OAB" | "Pedido avulso" | "Despacho" | "Assinatura" | "Audiência" | "Providência";

/** Uma "marca" diz em que número do painel o pedido entra. */
type Marca = { col?: ColMes; mes?: number; pessoa?: string; papel?: PapelPessoa };

export type Item = {
  tipo: TipoItem;
  quando: string; // dd/mm/aaaa hh:mm do pedido
  ms: number;
  processo: string;
  quem: string; // quem pediu (advogado ou servidor)
  oab: string;
  atendeu: string; // quem atendeu / responsável
  situacao: string;
  concluidoEm: string;
  dias: number | null; // do pedido à conclusão
  resumo: string;
  advChave: string; // advogado (para o ranking da advocacia)
  rotulos: string[]; // "o que a advocacia mais pede"
  marcas: Marca[];
};

export type Movimento = {
  geradoEm: string;
  ano: number;
  meses: MesMov[];
  pessoas: PessoaMov[];
  advogados: AdvMov[];
  pedem: [string, number][];
  tempoMedioDias: number | null;
  tempoN: number;
  itens: Item[];
  exemplo: boolean;
  avisos: string[];
};

export const COLUNAS: Record<ColMes, string> = {
  oabIndicacoes: "Indicações da OAB",
  oabAvulsos: "Pedidos avulsos",
  despachos: "Despachos marcados",
  despCancelados: "Despachos cancelados",
  assPedidas: "Assinaturas pedidas",
  assAssinadas: "Assinadas",
  audProntas: "Audiências prontas",
  provCriadas: "Providências criadas",
  provCumpridas: "Providências cumpridas",
  provFinalizadas: "Providências finalizadas",
};
export const PAPEIS: Record<PapelPessoa, string> = {
  assPedidas: "Assinaturas pedidas",
  audProntas: "Audiências preparadas",
  provPedidas: "Providências pedidas",
  provCumpridas: "Providências cumpridas",
  oabFinalizadas: "Prioridades da OAB finalizadas",
};

const MES_VAZIO = (mes: number): MesMov => ({
  mes, oabIndicacoes: 0, oabAvulsos: 0, despachos: 0, despCancelados: 0,
  assPedidas: 0, assAssinadas: 0, audProntas: 0, provCriadas: 0, provCumpridas: 0, provFinalizadas: 0,
});
const PESSOA_VAZIA = (nome: string): PessoaMov => ({ nome, assPedidas: 0, audProntas: 0, provPedidas: 0, provCumpridas: 0, oabFinalizadas: 0, total: 0 });

const DATA_RE = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/;
const DIA_MS = 86400000;

/** 'dd/MM/yyyy HH:mm' → milissegundos (fuso de Brasília aproximado em UTC-3). */
function ms(txt: string): number {
  const m = DATA_RE.exec(txt || "");
  if (!m) return 0;
  return Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] || 12) + 3, Number(m[5] || 0));
}
const curtoData = (txt: string) => {
  const m = DATA_RE.exec(txt || "");
  return m ? `${m[1].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[3]}${m[4] ? ` ${m[4].padStart(2, "0")}:${m[5]}` : ""}` : (txt || "").slice(0, 16);
};
const dias = (ini: number, fim: number) => (ini && fim && fim >= ini ? Math.max(0, Math.round((fim - ini) / DIA_MS)) : null);
const soDigitos = (s: string) => (s || "").replace(/\D/g, "");
const chaveAdv = (nome: string, oab: string) => ((nome || "").trim().toLowerCase() || soDigitos(oab)).replace(/\s+/g, " ");

/** Agrega a lista de pedidos nos números do painel. */
function agregar(itens: Item[], ano: number, avisos: string[], exemplo: boolean): Movimento {
  const meses = new Map<number, MesMov>();
  const pessoas = new Map<string, PessoaMov>();
  const advogados = new Map<string, AdvMov>();
  const pedem = new Map<string, number>();
  let tempoSoma = 0, tempoN = 0;
  for (const it of itens) {
    for (const mk of it.marcas) {
      if (mk.col && mk.mes) {
        if (!meses.has(mk.mes)) meses.set(mk.mes, MES_VAZIO(mk.mes));
        meses.get(mk.mes)![mk.col]++;
      }
      if (mk.pessoa && mk.papel) {
        const n = mk.pessoa.trim();
        if (!pessoas.has(n)) pessoas.set(n, PESSOA_VAZIA(n));
        pessoas.get(n)![mk.papel]++;
      }
    }
    if (it.advChave && (it.tipo === "Indicação OAB" || it.tipo === "Pedido avulso" || it.tipo === "Despacho")) {
      if (!advogados.has(it.advChave)) advogados.set(it.advChave, { chave: it.advChave, nome: it.quem, oab: it.oab, indicacoes: 0, avulsos: 0, despachos: 0, total: 0 });
      const a = advogados.get(it.advChave)!;
      if (!a.oab && it.oab) a.oab = it.oab;
      if (it.tipo === "Indicação OAB") a.indicacoes++;
      else if (it.tipo === "Pedido avulso") a.avulsos++;
      else a.despachos++;
    }
    for (const r of it.rotulos) pedem.set(r, (pedem.get(r) || 0) + 1);
    if ((it.tipo === "Indicação OAB" || it.tipo === "Pedido avulso") && it.situacao === "Finalizado" && it.dias !== null) {
      tempoSoma += it.dias;
      tempoN++;
    }
  }
  for (const p of pessoas.values()) p.total = p.assPedidas + p.audProntas + p.provPedidas + p.provCumpridas + p.oabFinalizadas;
  for (const a of advogados.values()) a.total = a.indicacoes + a.avulsos + a.despachos;
  return {
    geradoEm: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "").slice(0, 16),
    ano,
    meses: [...meses.values()].sort((a, b) => a.mes - b.mes),
    pessoas: [...pessoas.values()].filter((p) => p.total > 0).sort((a, b) => b.total - a.total),
    advogados: [...advogados.values()].filter((a) => a.total > 0).sort((a, b) => b.total - a.total).slice(0, 12),
    pedem: [...pedem.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
    tempoMedioDias: tempoN ? Math.round(tempoSoma / tempoN) : null,
    tempoN,
    itens: itens.sort((a, b) => b.ms - a.ms),
    exemplo,
    avisos,
  };
}

/* ------------------------------------------------------------------ */
/* Recorte: qual número foi aberto (parâmetro "ver") e busca por processo */
/* ------------------------------------------------------------------ */

/** Chaves de recorte: m.<mes>.<col> · c.<col> (ano) · a.<adv>.<tipo|total> · p.<rótulo> · s.<nome>.<papel|total> */
export function recortar(mv: Movimento, ver: string, proc: string, podeServidor: boolean): { titulo: string; itens: Item[] } | null {
  const q = soDigitos(proc);
  if (proc.trim() && q.length < 5) return { titulo: `Busca por processo: digite ao menos 5 números`, itens: [] };
  if (q.length >= 5) {
    const itens = mv.itens.filter((i) => soDigitos(i.processo).includes(q)).sort((a, b) => a.ms - b.ms);
    return { titulo: `Tudo do processo ${proc.trim()} no portal`, itens };
  }
  if (!ver) return null;
  const [k, ...resto] = ver.split(".");
  if (k === "m" && resto.length === 2) {
    const mes = Number(resto[0]);
    const col = resto[1] as ColMes;
    if (!(col in COLUNAS)) return null;
    return { titulo: `${COLUNAS[col]} · ${nomeMes(mes)}`, itens: mv.itens.filter((i) => i.marcas.some((m) => m.col === col && m.mes === mes)) };
  }
  if (k === "c" && resto.length === 1) {
    const col = resto[0] as ColMes;
    if (!(col in COLUNAS)) return null;
    return { titulo: `${COLUNAS[col]} · ano inteiro`, itens: mv.itens.filter((i) => i.marcas.some((m) => m.col === col)) };
  }
  if (k === "a" && resto.length >= 2) {
    const tipo = resto[resto.length - 1];
    const adv = decodeURIComponent(resto.slice(0, -1).join("."));
    const a = mv.advogados.find((x) => x.chave === adv);
    const filtroTipo: Record<string, TipoItem | ""> = { indicacoes: "Indicação OAB", avulsos: "Pedido avulso", despachos: "Despacho", total: "" };
    if (!(tipo in filtroTipo)) return null;
    const t = filtroTipo[tipo];
    return {
      titulo: `${a?.nome || "Advogado(a)"}${t ? ` · ${t === "Despacho" ? "despachos" : t === "Pedido avulso" ? "pedidos avulsos" : "indicações"}` : " · todos os pedidos"}`,
      itens: mv.itens.filter((i) => i.advChave === adv && (t ? i.tipo === t : ["Indicação OAB", "Pedido avulso", "Despacho"].includes(i.tipo))),
    };
  }
  if (k === "p" && resto.length) {
    const r = decodeURIComponent(resto.join("."));
    return { titulo: `O que a advocacia pede · ${r}`, itens: mv.itens.filter((i) => i.rotulos.includes(r)) };
  }
  if (k === "s" && resto.length >= 2 && podeServidor) {
    const papel = resto[resto.length - 1];
    const nome = decodeURIComponent(resto.slice(0, -1).join("."));
    if (papel !== "total" && !(papel in PAPEIS)) return null;
    return {
      titulo: `${nome} · ${papel === "total" ? "todas as interações" : PAPEIS[papel as PapelPessoa].toLowerCase()}`,
      itens: mv.itens.filter((i) => i.marcas.some((m) => m.pessoa === nome && (papel === "total" ? Boolean(m.papel) : m.papel === papel))),
    };
  }
  return null;
}

function nomeMes(m: number) {
  return ["", "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"][m] || "";
}

/** Planilha (CSV, separada por ponto e vírgula, com BOM para o Excel abrir acentuado). */
export function paraCsv(itens: Item[]): string {
  const esc = (v: string | number | null) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const cab = ["Tipo", "Pedido em", "Processo", "Quem pediu", "OAB", "Quem atendeu", "Situação", "Concluído em", "Dias até a conclusão", "Detalhe"];
  const linhas = itens.map((i) => [i.tipo, i.quando, i.processo, i.quem, i.oab, i.atendeu, i.situacao, i.concluidoEm, i.dias, i.resumo].map(esc).join(";"));
  return "\uFEFF" + [cab.join(";"), ...linhas].join("\r\n");
}

/* ------------------------------------------------------------------ */
/* Leitura                                                              */
/* ------------------------------------------------------------------ */

export async function getMovimento(): Promise<Movimento> {
  const ano = Number(ymd().slice(0, 4));
  if (demoMode || !googleConfigured || !config.sheetMuralId) return agregar(exemplo(ano), ano, [], true);

  const mesDe = (txt: string) => {
    const m = DATA_RE.exec(txt || "");
    return m && Number(m[3]) === ano ? Number(m[2]) : 0;
  };
  const avisos: string[] = [];
  const ler = (id: string, faixa: string, rotulo: string) =>
    readSheet(id, faixa, 300).catch(() => { avisos.push(rotulo); return [] as string[][]; });

  const [prov, provHist, pendentes, assinados, preparo, prepHist, avulsos, tarefas, despMarc, despCanc] = await Promise.all([
    ler(config.sheetMuralId, "'Providências'!A2:S5000", "Providências"),
    ler(config.sheetMuralId, "'Providências – histórico'!A2:E9000", "histórico das providências"),
    config.sheetAssinaturasId ? ler(config.sheetAssinaturasId, "Pendentes!A2:F800", "fila de assinaturas") : [],
    config.sheetAssinaturasId ? ler(config.sheetAssinaturasId, "Assinados!A2:H5000", "assinados") : [],
    ler(config.sheetMuralId, "'Preparo audiências'!A2:G2000", "preparo das audiências"),
    ler(config.sheetMuralId, "'Preparo – histórico'!A2:D6000", "histórico do preparo"),
    ler(config.sheetMuralId, "'Pedidos de prioridade'!A2:H2000", "pedidos avulsos da OAB"),
    ler(config.sheetMuralId, "'Tarefas OAB'!A2:H5000", "movimentações das prioridades"),
    ler(config.sheetMuralId, "'Despachos marcados'!A2:H3000", "despachos marcados"),
    ler(config.sheetMuralId, "'Despachos cancelados'!A2:F2000", "despachos cancelados"),
  ]);
  const itens: Item[] = [];

  // ---- Providências: um pedido por linha; cumprida/finalizada pelo histórico.
  const histPorId = new Map<string, string[][]>();
  for (const r of provHist) {
    const id = (r[0] || "").trim();
    if (!id) continue;
    if (!histPorId.has(id)) histPorId.set(id, []);
    histPorId.get(id)!.push(r);
  }
  const SIT_PROV: Record<string, string> = { pendente: "Pendente", andamento: "Em andamento", aguardando: "Aguardando terceiro", ajuste: "Ajuste pedido", cumprida: "Cumprida", finalizada: "Finalizada", cancelada: "Cancelada" };
  for (const r of prov) {
    const id = (r[0] || "").trim();
    if (!id) continue;
    const hist = histPorId.get(id) || [];
    const cumpr = hist.find((h) => (h[3] || "").trim().toLowerCase() === "cumprida");
    const final = hist.find((h) => (h[3] || "").trim().toLowerCase() === "finalizada");
    const marcas: Marca[] = [];
    const mCri = mesDe(r[1] || "");
    if (mCri) marcas.push({ col: "provCriadas", mes: mCri });
    if ((r[2] || "").trim()) marcas.push({ pessoa: r[2], papel: "provPedidas" });
    if (cumpr) {
      const mC = mesDe(cumpr[1] || "");
      if (mC) marcas.push({ col: "provCumpridas", mes: mC });
      if ((cumpr[2] || "").trim()) marcas.push({ pessoa: cumpr[2], papel: "provCumpridas" });
    }
    if (final) {
      const mF = mesDe(final[1] || "");
      if (mF) marcas.push({ col: "provFinalizadas", mes: mF });
    }
    if (!marcas.length) continue;
    const ini = ms(r[1] || "");
    const fim = cumpr ? ms(cumpr[1] || "") : 0;
    itens.push({
      tipo: "Providência", quando: curtoData(r[1] || ""), ms: ini, processo: (r[4] || "").trim(),
      quem: (r[2] || "").trim(), oab: "", atendeu: (cumpr?.[2] || r[14] || r[3] || (r[13] ? `Setor ${r[13]}` : "")).trim(),
      situacao: SIT_PROV[(r[9] || "").trim()] || (r[9] || "").trim(), concluidoEm: cumpr ? curtoData(cumpr[1] || "") : "",
      dias: cumpr ? dias(ini, fim) : null, resumo: [(r[15] || "").trim(), separarAssinatura(r[6] || "").descricao.trim().slice(0, 140)].filter(Boolean).join(" — "),
      advChave: "", rotulos: [], marcas,
    });
  }

  // ---- Assinaturas: pedidas (pelo recebimento) e assinadas (data da assinatura).
  const ehAssinado = new Set(assinados);
  for (const r of [...pendentes, ...assinados]) {
    const assinado = ehAssinado.has(r);
    const marcas: Marca[] = [];
    const mP = mesDe(r[0] || "");
    if (mP) marcas.push({ col: "assPedidas", mes: mP });
    if ((r[5] || "").trim()) marcas.push({ pessoa: r[5], papel: "assPedidas" });
    if (assinado) {
      const mA = mesDe(r[7] || "");
      if (mA) marcas.push({ col: "assAssinadas", mes: mA });
    }
    if (!marcas.length) continue;
    const ini = ms(r[0] || ""), fim = assinado ? ms(r[7] || "") : 0;
    itens.push({
      tipo: "Assinatura", quando: curtoData(r[0] || ""), ms: ini, processo: (r[3] || "").trim(), quem: (r[5] || "").trim(), oab: "",
      atendeu: assinado ? "Juiz" : "", situacao: assinado ? "Assinado" : "Na fila", concluidoEm: assinado ? curtoData(r[7] || "") : "",
      dias: assinado ? dias(ini, fim) : null, resumo: [(r[4] || "").trim(), (r[1] || "").trim(), (r[2] || "").trim()].filter(Boolean).join(" · "),
      advChave: "", rotulos: [], marcas,
    });
  }

  // ---- Audiências: conferência que ficou pronta.
  const prepPorId = new Map(preparo.map((r) => [(r[0] || "").trim(), r]));
  const prontaPorId = new Set<string>();
  for (const r of prepHist) {
    if (!/situa[cç][aã]o:\s*pronta/i.test(r[3] || "")) continue;
    const id = (r[0] || "").trim();
    if (prontaPorId.has(id)) continue;
    prontaPorId.add(id);
    const p = prepPorId.get(id) || [];
    const marcas: Marca[] = [];
    const mes = mesDe(r[1] || "");
    if (mes) marcas.push({ col: "audProntas", mes });
    if ((r[2] || "").trim()) marcas.push({ pessoa: r[2], papel: "audProntas" });
    if (!marcas.length) continue;
    itens.push({
      tipo: "Audiência", quando: curtoData(r[1] || ""), ms: ms(r[1] || ""), processo: (p[3] || "").trim(), quem: "",
      oab: "", atendeu: (r[2] || "").trim(), situacao: "Pronta", concluidoEm: curtoData(r[1] || ""), dias: null,
      resumo: [(p[2] || "").trim(), p[1] ? `audiência em ${curtoData(p[1])}` : ""].filter(Boolean).join(" · "), advChave: "", rotulos: [], marcas,
    });
  }

  // ---- OAB: movimentações das prioridades (Tarefas OAB): última situação e primeira conclusão.
  const ultima = new Map<string, string[]>();
  const conclusao = new Map<string, string>();
  for (const r of tarefas) {
    const k = (r[0] || "").trim();
    if (!k) continue;
    ultima.set(k, r);
    if (["finalizado", "sem_prioridade", "ordem_prioridades"].includes((r[5] || "").trim()) && !conclusao.has(k)) conclusao.set(k, r[7] || "");
  }
  const SIT_OAB: Record<string, string> = { pendente: "Pendente", andamento: "Em andamento", finalizado: "Finalizado", sem_prioridade: "Finalizado", ordem_prioridades: "Finalizado", urgencia: "Em andamento" };
  const estadoOab = (chave: string, ini: number) => {
    const u = ultima.get(chave);
    const sit = SIT_OAB[(u?.[5] || "").trim()] || "Pendente";
    const fimTxt = sit === "Finalizado" ? conclusao.get(chave) || "" : "";
    const marcas: Marca[] = sit === "Finalizado" && (u?.[4] || "").trim() ? [{ pessoa: u![4], papel: "oabFinalizadas" }] : [];
    return { sit, atendeu: (u?.[4] || u?.[3] || "").trim(), concluidoEm: fimTxt ? curtoData(fimTxt) : "", dias: fimTxt ? dias(ini, ms(fimTxt)) : null, marcas };
  };

  // Pedidos avulsos (área de despacho).
  for (const r of avulsos) {
    const mes = mesDe(r[0] || "");
    if (!mes) continue;
    const recebido = (r[0] || "").slice(0, 16);
    const ini = ms(r[0] || "");
    const e = estadoOab(chaveAvulsa(recebido, r[5] || ""), ini);
    const { hipotese, texto } = separarHipotese(r[6] || "");
    itens.push({
      tipo: "Pedido avulso", quando: curtoData(r[0] || ""), ms: ini, processo: (r[5] || "").trim(), quem: (r[1] || "").trim(), oab: (r[2] || "").trim(),
      atendeu: e.atendeu, situacao: e.sit, concluidoEm: e.concluidoEm, dias: e.dias, resumo: texto.slice(0, 140),
      advChave: chaveAdv(r[1] || "", r[2] || ""), rotulos: [hipotese || "Pedido avulso sem hipótese marcada"],
      marcas: [{ col: "oabAvulsos", mes }, ...e.marcas],
    });
  }

  // Indicações mensais (formulário da OAB). O tempo conta do fechamento do envio (dia 10).
  try {
    const atual = ymd().slice(0, 7);
    const prim = await getPrioridades(atual);
    for (const m of prim.meses.filter((x) => x.startsWith(String(ano)))) {
      const r = m === atual ? prim : await getPrioridades(m);
      if (r.exemplo) continue;
      const mes = Number(m.slice(5, 7));
      const ini = Date.UTC(Number(m.slice(0, 4)), mes - 1, 10, 15);
      for (const it of r.itens) {
        const e = estadoOab(chaveMensal(m, it.numero, it.email || it.oab || it.advogado), ini);
        itens.push({
          tipo: "Indicação OAB", quando: curtoData(it.recebido), ms: ms(it.recebido) || ini, processo: it.numero, quem: it.advogado, oab: it.oab,
          atendeu: e.atendeu, situacao: e.sit, concluidoEm: e.concluidoEm, dias: e.dias,
          resumo: [`prioridade ${it.ordem}`, it.legais.join(", "), it.justificativa.slice(0, 120)].filter(Boolean).join(" · "),
          advChave: chaveAdv(it.advogado, it.oab), rotulos: it.legais.length ? it.legais : ["Indicação sem hipótese marcada"],
          marcas: [{ col: "oabIndicacoes", mes }, ...e.marcas],
        });
      }
    }
  } catch {
    avisos.push("indicações da OAB");
  }

  // Despachos marcados (+ cancelamento, quando houver).
  const canceladoEm = new Map<string, string>();
  for (const r of despCanc) {
    const k = soDigitos(r[2] || "").slice(0, 12); // ddmmaaaahhmm da data marcada
    if (k) canceladoEm.set(k, r[0] || "");
    const mes = mesDe(r[0] || "");
    if (!mes) continue;
    itens.push({
      tipo: "Despacho", quando: curtoData(r[0] || ""), ms: ms(r[0] || ""), processo: "", quem: (r[1] || "").replace(/^Despacho( presencial)? – /, "").trim(), oab: "",
      atendeu: (r[4] || "").trim(), situacao: "Cancelado", concluidoEm: curtoData(r[0] || ""), dias: null,
      resumo: [`marcado para ${(r[2] || "").trim()}`, (r[5] || "").trim()].filter(Boolean).join(" · "), advChave: "", rotulos: [],
      marcas: [{ col: "despCancelados", mes }],
    });
  }
  for (const r of despMarc) {
    const mes = mesDe(r[0] || "");
    if (!mes) continue;
    const cancel = canceladoEm.get(soDigitos(r[1] || "").slice(0, 12));
    const realizado = !cancel && ms(r[1] || "") < Date.now();
    itens.push({
      tipo: "Despacho", quando: curtoData(r[0] || ""), ms: ms(r[0] || ""), processo: (r[6] || "").trim(), quem: (r[2] || "").trim(), oab: (r[3] || "").trim(),
      atendeu: (r[7] || "").trim(), situacao: cancel ? "Cancelado" : realizado ? "Realizado" : "Marcado", concluidoEm: curtoData(r[1] || ""),
      dias: dias(ms(r[0] || ""), ms(r[1] || "")), resumo: [`despacho em ${curtoData(r[1] || "")}`, (r[5] || "").trim()].filter(Boolean).join(" · "),
      advChave: chaveAdv(r[2] || "", r[3] || ""), rotulos: [/presencial/i.test(r[5] || "") ? "Despacho presencial" : "Despacho por videoconferência"],
      marcas: [{ col: "despachos", mes }],
    });
  }

  return agregar(itens, ano, avisos, false);
}

/* ------------------------------------------------------------------ */
/* Demonstração: pedidos fictícios coerentes entre si                  */
/* ------------------------------------------------------------------ */

function exemplo(ano: number): Item[] {
  let semente = 7;
  const rnd = () => ((semente = (semente * 9301 + 49297) % 233280) / 233280);
  const escolhe = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];
  const servidores = ["Chefe de Secretaria (exemplo)", "Servidora A (exemplo)", "Servidora B (exemplo)", "Servidor C (exemplo)", "Servidora D (exemplo)"];
  const advs: [string, string][] = [["Advogada Exemplo", "MG 123.456"], ["Advogado Exemplo", "MG 98.765"], ["Advogado Exemplo 2", "MG 55.555"], ["Advogada Exemplo 3", "MG 77.777"]];
  const hips = ["Doenças graves", "Réu preso", "Pessoa idosa (60+)", "Tutela de urgência pendente"];
  const proc = (n: number) => `500${String(1000 + n).padStart(4, "0")}-${10 + (n % 80)}.2026.8.13.0000`;
  const data = (mes: number, dia: number, h = 10) => `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano} ${String(h).padStart(2, "0")}:${String(Math.floor(rnd() * 60)).padStart(2, "0")}`;
  const itens: Item[] = [];
  const base = (tipo: TipoItem, q: string, p: string): Item => ({ tipo, quando: q, ms: ms(q), processo: p, quem: "", oab: "", atendeu: "", situacao: "", concluidoEm: "", dias: null, resumo: "", advChave: "", rotulos: [], marcas: [] });
  const fim = (q: string, d: number, mesMax: number) => {
    const t = ms(q) + d * DIA_MS;
    const dt = new Date(t - 3 * 3600000);
    const mes = Math.min(mesMax, dt.getUTCMonth() + 1);
    return { txt: `${String(dt.getUTCDate()).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano} 15:${String(Math.floor(rnd() * 60)).padStart(2, "0")}`, mes };
  };
  let n = 0;
  const plano: [number, number, number, number, number, number, number][] = [
    // mês, indicações, avulsos, despachos, assinaturas, audiências, providências
    [10, 5, 1, 6, 38, 9, 14],
    [11, 4, 2, 8, 45, 12, 19],
    [12, 2, 1, 5, 21, 6, 12],
  ];
  for (const [mes, ind, avu, des, ass, aud, prv] of plano) {
    const ultimoDia = mes === 12 ? 11 : 28;
    for (let i = 0; i < ind + avu; i++) {
      const [nome, oab] = advs[i % advs.length === 3 && i < ind ? 0 : i % advs.length];
      const avulso = i >= ind;
      const q = data(mes, avulso ? 2 + Math.floor(rnd() * (ultimoDia - 2)) : 1 + Math.floor(rnd() * 9));
      const it = base(avulso ? "Pedido avulso" : "Indicação OAB", q, proc(n++));
      const fecha = mes < 12 || rnd() > 0.5;
      const resp = escolhe(servidores);
      const d = 3 + Math.floor(rnd() * 14);
      const f = fim(q, d, 12);
      Object.assign(it, {
        quem: nome, oab, advChave: chaveAdv(nome, oab), atendeu: resp, situacao: fecha ? "Finalizado" : "Em andamento",
        concluidoEm: fecha ? f.txt : "", dias: fecha ? d : null, rotulos: [escolhe(hips)], resumo: avulso ? "Pedido pela área de despacho." : `prioridade ${1 + (i % 3)}`,
        marcas: [{ col: avulso ? "oabAvulsos" : "oabIndicacoes", mes }, ...(fecha ? [{ pessoa: resp, papel: "oabFinalizadas" as PapelPessoa }] : [])],
      });
      itens.push(it);
    }
    for (let i = 0; i < des; i++) {
      const [nome, oab] = advs[(i + mes) % advs.length];
      const q = data(mes, 1 + Math.floor(rnd() * ultimoDia));
      const it = base("Despacho", q, proc(n++));
      const pres = rnd() > 0.65;
      Object.assign(it, {
        quem: nome, oab, advChave: chaveAdv(nome, oab), atendeu: rnd() > 0.7 ? `secretaria (${escolhe(servidores)})` : "advocacia",
        situacao: mes < 12 ? "Realizado" : "Marcado", concluidoEm: fim(q, 3, 12).txt, dias: 3, resumo: pres ? "presencial" : "videoconferência",
        rotulos: [pres ? "Despacho presencial" : "Despacho por videoconferência"], marcas: [{ col: "despachos", mes }],
      });
      itens.push(it);
    }
    if (mes === 11) {
      const q = data(11, 20, 9);
      itens.push({ ...base("Despacho", q, ""), quem: "Advogado Exemplo 2", situacao: "Cancelado", concluidoEm: curtoData(q), atendeu: "Advogado Exemplo 2", resumo: "cancelado pelo advogado", marcas: [{ col: "despCancelados", mes: 11 }] });
    }
    for (let i = 0; i < ass; i++) {
      const q = data(mes, 1 + Math.floor(rnd() * ultimoDia), 9 + Math.floor(rnd() * 8));
      const serv = servidores[Math.floor(rnd() * rnd() * servidores.length)];
      const assinou = mes < 12 || rnd() > 0.15;
      const f = fim(q, Math.floor(rnd() * 2), 12);
      itens.push({
        ...base("Assinatura", q, proc(n++)), quem: serv, atendeu: assinou ? "Juiz" : "", situacao: assinou ? "Assinado" : "Na fila",
        concluidoEm: assinou ? f.txt : "", dias: assinou ? Math.floor(rnd() * 2) : null, resumo: escolhe(["Alvará", "Mandado de prisão", "Ofício", "Decisão liminar", "Sentença"]),
        marcas: [{ col: "assPedidas", mes }, { pessoa: serv, papel: "assPedidas" }, ...(assinou ? [{ col: "assAssinadas" as ColMes, mes: f.mes }] : [])],
      });
    }
    for (let i = 0; i < aud; i++) {
      const q = data(mes, 1 + Math.floor(rnd() * ultimoDia), 16);
      const serv = escolhe(servidores);
      itens.push({ ...base("Audiência", q, proc(n++)), atendeu: serv, situacao: "Pronta", concluidoEm: curtoData(q), resumo: escolhe(["AIJ criminal", "AIJ cível", "Conciliação", "Júri"]), marcas: [{ col: "audProntas", mes }, { pessoa: serv, papel: "audProntas" }] });
    }
    for (let i = 0; i < prv; i++) {
      const q = data(mes, 1 + Math.floor(rnd() * ultimoDia), 11);
      const pediu = escolhe(servidores), fez = escolhe(servidores.filter((s) => s !== pediu));
      const cumpriu = mes < 12 ? rnd() > 0.15 : rnd() > 0.4;
      const d = 1 + Math.floor(rnd() * 6);
      const f = fim(q, d, 12);
      itens.push({
        ...base("Providência", q, proc(n++)), quem: pediu, atendeu: fez, situacao: cumpriu ? (mes < 12 ? "Finalizada" : "Cumprida") : "Em andamento",
        concluidoEm: cumpriu ? f.txt : "", dias: cumpriu ? d : null, resumo: escolhe(["Elaborar minuta", "Expedir ofício", "Juntar documento", "Certificar", "Cumprir mandado"]),
        marcas: [{ col: "provCriadas", mes }, { pessoa: pediu, papel: "provPedidas" }, ...(cumpriu ? [{ col: "provCumpridas" as ColMes, mes: f.mes }, { pessoa: fez, papel: "provCumpridas" as PapelPessoa }] : []), ...(cumpriu && mes < 12 ? [{ col: "provFinalizadas" as ColMes, mes: f.mes }] : [])],
      });
    }
  }
  // Um processo de exemplo que passa por várias frentes, para a busca por processo mostrar a linha do tempo.
  const exemplar = "5009999-99.2026.8.13.0000";
  for (const [tipo, mes] of [["Indicação OAB", 10], ["Providência", 10], ["Assinatura", 11], ["Audiência", 11], ["Despacho", 12]] as [TipoItem, number][]) {
    const it = itens.find((i) => i.tipo === tipo && i.marcas.some((m) => m.mes === mes) && i.processo !== exemplar);
    if (it) it.processo = exemplar;
  }
  return itens;
}
