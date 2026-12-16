import "server-only";
import { chamar } from "./despachos";
import { getUnidade } from "./unidade";
import { demoMode } from "./config";

/**
 * Produtividade do gabinete: o Apps Script (ação "produtividade") lê a planilha de controle de minutas
 * informada na aba Unidade ("Planilha de produtividade do gabinete"), com a conta do juiz, e devolve só
 * totais conferidos a partir das linhas. A planilha não precisa ser compartilhada com a conta de serviço.
 * Guardado 10 minutos no Apps Script e 10 minutos aqui.
 */

export type Contagem = Record<string, number>;
export type PorResp = Record<string, { total: number } & Contagem>;
export type Mes = {
  aba: string; mes: number; total: number; tipo: Contagem; resp: PorResp; just: Contagem; sis: Contagem;
  semTipo: number; foraDoMes: number; dataInvalida: number; dias: Contagem;
};
export type Produtividade = { ok?: boolean; erro?: string; ano: number; geradoEm: string; meses: Mes[]; duplicadas: number; avisos: string[] };

export const TIPOS = ["Decisão", "Despacho", "Sentença"] as const;

let memo: { em: number; id: string; dados: Produtividade } | null = null;

/** Só no modo demonstração: números inventados, para conferir a página sem a planilha. */
function exemplo(): Produtividade {
  const gente = ["Servidor A", "Servidora B", "Servidora C", "Servidor D", "Servidora E"];
  const agora = new Date(), atual = agora.getMonth() + 1;
  const meses = Array.from({ length: atual }, (_, i): Mes => {
    const f = i + 1 === atual ? 0.5 : 1;
    const resp: PorResp = {}, tipo: Contagem = {};
    let total = 0;
    gente.forEach((n, k) => {
      const d = Math.round((24 + ((i * 7 + k * 5) % 13) - k * 3) * f), p = Math.round((19 + ((i * 5 + k * 3) % 9) - k * 2) * f), s = Math.round((15 + ((i * 3 + k * 7) % 11) - k * 2) * f);
      resp[n] = { total: d + p + s, "Decisão": d, "Despacho": p, "Sentença": s } as PorResp[string];
      for (const [t, v] of [["Decisão", d], ["Despacho", p], ["Sentença", s]] as const) tipo[t] = (tipo[t] || 0) + v;
      total += d + p + s;
    });
    return { aba: String(i + 1), mes: i + 1, total, tipo, resp, just: { "Cível": Math.round(total * 0.64), Criminal: Math.round(total * 0.28), Juizado: total - Math.round(total * 0.64) - Math.round(total * 0.28) }, sis: { PJe: Math.round(total * 0.52), eproc: Math.round(total * 0.41), SEEU: total - Math.round(total * 0.52) - Math.round(total * 0.41) }, semTipo: i % 4 === 0 ? 2 : 0, foraDoMes: i % 5 === 0 ? 1 : 0, dataInvalida: 0, dias: {} };
  });
  return { ok: true, ano: agora.getFullYear(), geradoEm: "demonstração", meses, duplicadas: 1, avisos: [] };
}

/** Link da planilha configurada, ou "" se o painel estiver desligado. */
export async function planilhaGabinete() {
  const id = (await getUnidade()).planilhaProdutividade;
  return id ? `https://docs.google.com/spreadsheets/d/${id}/edit` : "";
}

export async function getProdutividadeGabinete(): Promise<Produtividade | null | "sem-planilha"> {
  if (demoMode) return exemplo();
  const id = (await getUnidade()).planilhaProdutividade;
  if (!id) return "sem-planilha";
  if (memo && memo.id === id && Date.now() - memo.em < 10 * 60 * 1000) return memo.dados;
  const r = await chamar<Produtividade>({ acao: "produtividade", planilha: id });
  if (!r?.ok || !Array.isArray(r.meses)) return null;
  memo = { em: Date.now(), id, dados: r };
  return r;
}
