import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet } from "./google";
import { getPrioridades } from "./oab";
import { separarHipotese } from "./hipoteses";
import { ymd } from "./datas";

/**
 * Movimento do portal para a aba Produtividade: números da OAB (indicações, pedidos avulsos,
 * despachos marcados) e das interações entre os servidores (assinaturas, audiências, providências),
 * lidos dos históricos que o próprio portal grava nas planilhas.
 */

export type MesMov = {
  mes: number;
  oabIndicacoes: number; // processos indicados no formulário mensal da OAB
  oabAvulsos: number; // pedidos avulsos enviados pela área de despacho
  despachos: number; // despachos com advogados marcados (aba "Despachos marcados")
  despCancelados: number;
  assPedidas: number; // pedidos de assinatura recebidos
  assAssinadas: number; // assinados pelo juiz
  audProntas: number; // conferências de audiência que ficaram prontas
  provCriadas: number;
  provCumpridas: number;
  provFinalizadas: number;
};

export type PessoaMov = {
  nome: string;
  assPedidas: number; // pedidos de assinatura que o servidor enviou
  audProntas: number; // conferências de audiência que deixou prontas
  provPedidas: number; // providências que pediu
  provCumpridas: number; // providências que cumpriu
  oabFinalizadas: number; // prioridades da OAB que finalizou
  total: number;
};

export type AdvMov = { nome: string; oab: string; indicacoes: number; avulsos: number; despachos: number; total: number };

export type Movimento = {
  geradoEm: string; ano: number; meses: MesMov[]; pessoas: PessoaMov[];
  /** Advogados que mais pediram no ano (indicações + avulsos + despachos). */
  advogados: AdvMov[];
  /** O que mais pedem: hipótese legal das prioridades e modalidade dos despachos. */
  pedem: [string, number][];
  /** Prioridades finalizadas: tempo médio, em dias, do pedido à conclusão (e quantas entraram na conta). */
  tempoMedioDias: number | null;
  tempoN: number;
  exemplo: boolean; avisos: string[];
};

const MES_VAZIO = (mes: number): MesMov => ({
  mes, oabIndicacoes: 0, oabAvulsos: 0, despachos: 0, despCancelados: 0,
  assPedidas: 0, assAssinadas: 0, audProntas: 0, provCriadas: 0, provCumpridas: 0, provFinalizadas: 0,
});
const PESSOA_VAZIA = (nome: string): PessoaMov => ({ nome, assPedidas: 0, audProntas: 0, provPedidas: 0, provCumpridas: 0, oabFinalizadas: 0, total: 0 });

const DATA_RE = /(\d{1,2})\/(\d{1,2})\/(\d{4})/;

function exemplo(): Movimento {
  const base: [number, Partial<MesMov>][] = [
    [10, { oabIndicacoes: 5, oabAvulsos: 1, despachos: 6, assPedidas: 38, assAssinadas: 36, audProntas: 9, provCriadas: 14, provCumpridas: 11, provFinalizadas: 10 }],
    [11, { oabIndicacoes: 4, oabAvulsos: 2, despachos: 8, despCancelados: 1, assPedidas: 45, assAssinadas: 44, audProntas: 12, provCriadas: 19, provCumpridas: 16, provFinalizadas: 15 }],
    [12, { oabIndicacoes: 2, oabAvulsos: 1, despachos: 5, assPedidas: 21, assAssinadas: 18, audProntas: 6, provCriadas: 12, provCumpridas: 7, provFinalizadas: 5 }],
  ];
  const pessoas: [string, Partial<PessoaMov>][] = [
    ["Chefe de Secretaria (exemplo)", { assPedidas: 31, audProntas: 8, provPedidas: 9, provCumpridas: 7, oabFinalizadas: 3 }],
    ["Servidora A (exemplo)", { assPedidas: 24, audProntas: 11, provPedidas: 5, provCumpridas: 9, oabFinalizadas: 1 }],
    ["Servidora B (exemplo)", { assPedidas: 22, audProntas: 5, provPedidas: 3, provCumpridas: 8, oabFinalizadas: 2 }],
    ["Servidor C (exemplo)", { assPedidas: 15, audProntas: 2, provPedidas: 4, provCumpridas: 6, oabFinalizadas: 1 }],
    ["Servidora D (exemplo)", { assPedidas: 12, audProntas: 1, provPedidas: 2, provCumpridas: 4 }],
  ];
  return {
    geradoEm: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "").slice(0, 16),
    ano: Number(ymd().slice(0, 4)),
    meses: base.map(([mes, v]) => ({ ...MES_VAZIO(mes), ...v })),
    pessoas: pessoas.map(([nome, v]) => {
      const p = { ...PESSOA_VAZIA(nome), ...v };
      p.total = p.assPedidas + p.audProntas + p.provPedidas + p.provCumpridas + p.oabFinalizadas;
      return p;
    }).sort((a, b) => b.total - a.total),
    advogados: [
      { nome: "Advogada Exemplo", oab: "MG 123.456", indicacoes: 6, avulsos: 2, despachos: 5, total: 13 },
      { nome: "Advogado Exemplo", oab: "MG 98.765", indicacoes: 3, avulsos: 1, despachos: 4, total: 8 },
      { nome: "Advogado Exemplo 2", oab: "MG 55.555", indicacoes: 2, avulsos: 1, despachos: 3, total: 6 },
      { nome: "Advogada Exemplo 3", oab: "MG 77.777", indicacoes: 0, avulsos: 0, despachos: 4, total: 4 },
    ],
    pedem: [
      ["Despacho por videoconferência", 13],
      ["Despacho presencial", 6],
      ["Doenças graves", 5],
      ["Réu preso", 3],
      ["Pessoa idosa (60+)", 3],
      ["Tutela de urgência pendente", 2],
    ],
    tempoMedioDias: 9,
    tempoN: 7,
    exemplo: true,
    avisos: [],
  };
}

const DIA_MS = 86400000;
/** 'dd/MM/yyyy HH:mm' → milissegundos (meio-dia, para a diferença em dias não sofrer com fuso). */
function ms(txt: string): number {
  const m = DATA_RE.exec(txt || "");
  return m ? Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12) : 0;
}

export async function getMovimento(): Promise<Movimento> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) return exemplo();
  const ano = Number(ymd().slice(0, 4));
  const mesDe = (txt: string) => {
    const m = DATA_RE.exec(txt || "");
    return m && Number(m[3]) === ano ? Number(m[2]) : 0;
  };
  const meses = new Map<number, MesMov>();
  const mm = (n: number) => {
    if (!meses.has(n)) meses.set(n, MES_VAZIO(n));
    return meses.get(n)!;
  };
  const pessoas = new Map<string, PessoaMov>();
  const pp = (nome: string) => {
    const n = nome.trim();
    if (!pessoas.has(n)) pessoas.set(n, PESSOA_VAZIA(n));
    return pessoas.get(n)!;
  };
  const advogados = new Map<string, AdvMov>();
  const adv = (nome: string, oab: string) => {
    const k = (nome || "").trim().toLowerCase() || (oab || "").trim().toLowerCase();
    if (!k) return null;
    if (!advogados.has(k)) advogados.set(k, { nome: (nome || "").trim(), oab: (oab || "").trim(), indicacoes: 0, avulsos: 0, despachos: 0, total: 0 });
    const a = advogados.get(k)!;
    if (!a.oab && oab) a.oab = oab.trim();
    return a;
  };
  const pedem = new Map<string, number>();
  const pede = (rotulo: string) => {
    const r = (rotulo || "").trim();
    if (r) pedem.set(r, (pedem.get(r) || 0) + 1);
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
    ler(config.sheetMuralId, "'Despachos marcados'!A2:H3000", "despachos marcados (a aba nasce com o primeiro despacho após esta versão)"),
    ler(config.sheetMuralId, "'Despachos cancelados'!A2:F2000", "despachos cancelados"),
  ]);

  // Providências: criadas (aba), pedidas por pessoa; cumpridas/finalizadas pelo histórico.
  for (const r of prov) {
    const mes = mesDe(r[1] || "");
    if (mes) mm(mes).provCriadas++;
    if ((r[2] || "").trim()) pp(r[2]).provPedidas++;
  }
  for (const r of provHist) {
    const sit = (r[3] || "").trim().toLowerCase();
    const mes = mesDe(r[1] || "");
    if (sit === "cumprida") {
      if (mes) mm(mes).provCumpridas++;
      if ((r[2] || "").trim()) pp(r[2]).provCumpridas++;
    }
    if (sit === "finalizada" && mes) mm(mes).provFinalizadas++;
  }

  // Assinaturas: pedidas (Pendentes + Assinados, pelo recebimento) e assinadas (data da assinatura).
  for (const r of [...pendentes, ...assinados]) {
    const mes = mesDe(r[0] || "");
    if (mes) mm(mes).assPedidas++;
    if ((r[5] || "").trim()) pp(r[5]).assPedidas++;
  }
  for (const r of assinados) {
    const mes = mesDe(r[7] || "");
    if (mes) mm(mes).assAssinadas++;
  }

  // Audiências: conferência que ficou pronta (histórico "Situação: Pronta").
  const prontasPorId = new Set<string>();
  for (const r of prepHist) {
    if (!/situa[cç][aã]o:\s*pronta/i.test(r[3] || "")) continue;
    const mes = mesDe(r[1] || "");
    if (mes) mm(mes).audProntas++;
    if ((r[2] || "").trim()) pp(r[2]).audProntas++;
    prontasPorId.add((r[0] || "").trim());
  }
  // Audiência pronta sem linha no histórico (registro antigo): conta pelo estado atual, sem mês.
  for (const r of preparo) {
    if ((r[6] || "").trim() !== "pronta" || prontasPorId.has((r[0] || "").trim())) continue;
    if ((r[4] || "").trim()) pp(r[4]).audProntas++;
  }

  // OAB: pedidos avulsos, prioridades finalizadas (última movimentação de cada processo) e despachos.
  for (const r of avulsos) {
    const mes = mesDe(r[0] || "");
    if (mes) mm(mes).oabAvulsos++;
    const a = adv(r[1] || "", r[2] || "");
    if (a) a.avulsos++;
    const h = separarHipotese(r[6] || "").hipotese;
    pede(h || "Pedido avulso sem hipótese marcada");
  }
  const primeiraConclusao = new Map<string, string>();
  const ultimaTarefa = new Map<string, string[]>();
  for (const r of tarefas) {
    const chave = (r[0] || "").trim();
    if (!chave) continue;
    ultimaTarefa.set(chave, r);
    if ((r[5] || "").trim() === "finalizado" && !primeiraConclusao.has(chave)) primeiraConclusao.set(chave, r[7] || "");
  }
  for (const r of ultimaTarefa.values()) {
    if ((r[5] || "").trim() !== "finalizado") continue;
    if ((r[4] || "").trim()) pp(r[4]).oabFinalizadas++;
  }
  // Tempo do pedido à conclusão (prioridades finalizadas): avulso conta do recebimento;
  // indicação mensal conta do fechamento do envio (dia 10 do mês).
  let tempoSoma = 0, tempoN = 0;
  for (const [chave, fim] of primeiraConclusao) {
    if ((ultimaTarefa.get(chave)?.[5] || "").trim() !== "finalizado") continue;
    const tFim = ms(fim);
    if (!tFim) continue;
    let tIni = 0;
    if (chave.startsWith("A|")) tIni = ms(chave.split("|")[1] || "");
    else if (chave.startsWith("M|")) {
      const m = /^M\|(\d{4})-(\d{2})/.exec(chave);
      if (m) tIni = Date.UTC(Number(m[1]), Number(m[2]) - 1, 10, 12);
    }
    if (!tIni || tFim < tIni) continue;
    tempoSoma += (tFim - tIni) / DIA_MS;
    tempoN++;
  }
  for (const r of despMarc) {
    const mes = mesDe(r[0] || "");
    if (mes) mm(mes).despachos++;
    const a = adv(r[2] || "", r[3] || "");
    if (a) a.despachos++;
    pede(/presencial/i.test(r[5] || "") ? "Despacho presencial" : "Despacho por videoconferência");
  }
  for (const r of despCanc) {
    const mes = mesDe(r[0] || "");
    if (mes) mm(mes).despCancelados++;
  }

  // Indicações mensais da OAB (formulário): conta os processos de cada mês do ano.
  try {
    const atual = ymd().slice(0, 7);
    const prim = await getPrioridades(atual);
    for (const m of prim.meses.filter((x) => x.startsWith(String(ano)))) {
      const r = m === atual ? prim : await getPrioridades(m);
      if (r.exemplo) continue;
      const n = Number(m.slice(5, 7));
      if (r.itens.length) mm(n).oabIndicacoes = r.itens.length;
      for (const it of r.itens) {
        const a = adv(it.advogado, it.oab);
        if (a) a.indicacoes++;
        if (it.legais.length) for (const l of it.legais) pede(l);
        else pede("Indicação sem hipótese marcada");
      }
    }
  } catch {
    avisos.push("indicações da OAB");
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
    exemplo: false,
    avisos,
  };
}
