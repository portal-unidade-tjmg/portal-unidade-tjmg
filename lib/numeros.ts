import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet, soSeNaoExiste } from "./google";

/** Números da comarca, copiados do painel "Estatísticas da 1ª Instância" do TJMG (um registro por mês). */

/** Painel do TJMG já filtrado pela comarca (nome em maiúsculas, como no painel). */
export const painelTJMG = (comarca: string) =>
  "https://qlik.tjmg.jus.br/single/?appid=762f97c1-51be-4d06-8ec7-bfa9979a9e7b&sheet=3cf40e13-d59f-4cb6-9235-4d6bc9f370ae&opt=currsel%2Cctxmenu" +
  (comarca ? "&select=COMARCA," + encodeURIComponent(comarca.toUpperCase()) : "");

export type MesNumeros = {
  mes: string; // aaaa-mm
  casosNovos: number; // entrados no mês
  julgados: number;
  baixados: number;
  pendentes: number; // no fim do mês
  suspensos: number;
  pendentesLiquidos: number;
  conclusosDecisao: number;
  conclusosJulgamento: number;
  coletadoEm: string;
};

export const CAMPOS = [
  "casosNovos",
  "julgados",
  "baixados",
  "pendentes",
  "suspensos",
  "pendentesLiquidos",
  "conclusosDecisao",
  "conclusosJulgamento",
] as const;

const EXEMPLO =
  "2025-01,213,204,254,8080,521,7558,524,592;2025-02,220,189,285,8048,514,7533,636,666;2025-03,181,158,263,7987,520,7466,671,640;2025-04,220,225,265,7930,512,7417,733,619;2025-05,212,148,282,7862,513,7348,729,679;2025-06,188,221,270,7775,501,7273,680,679;2025-07,241,379,321,7689,493,7195,411,516;2025-08,197,204,240,7642,493,7148,551,518;2025-09,186,279,234,7573,482,7090,676,437;2025-10,230,251,166,7675,484,7190,744,402;2025-11,170,220,260,7584,491,7092,821,351;2025-12,158,144,159,7600,509,7090,789,363;2026-01,204,153,136,7614,520,7094,891,403;2026-02,173,303,235,7550,521,7029,1081,359;2026-03,280,243,306,7520,519,7001,1246,318;2026-04,269,257,199,7580,519,7061,1043,199;2026-05,233,227,256,7557,529,7028,965,167;2026-06,323,222,176,7697,533,7164,959,134;2026-07,467,187,170,7995,516,7479,1053,224;2026-08,249,461,272,7946,497,7449,977,209;2026-09,263,222,390,7834,487,7348,1106,229;2026-10,241,211,198,7877,482,7396,1034,224;2026-11,249,179,205,7933,498,7436,753,153"
    .split(";")
    .map((l) => l.split(","));

function montar(r: string[]): MesNumeros | null {
  const mes = (r[0] || "").trim();
  if (!/^\d{4}-\d{2}$/.test(mes)) return null;
  const n = (i: number) => Number(String(r[i] ?? "").replace(/\./g, "").replace(",", "."));
  const o = { mes, coletadoEm: (r[9] || "").trim() } as MesNumeros;
  CAMPOS.forEach((c, i) => ((o as Record<string, unknown>)[c] = n(i + 1)));
  return CAMPOS.every((c) => Number.isFinite(o[c])) ? o : null;
}

export async function getNumeros(): Promise<{ meses: MesNumeros[]; exemplo: boolean }> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    return { meses: EXEMPLO.map(montar).filter(Boolean) as MesNumeros[], exemplo: true };
  }
  try {
    const rows = await readSheet(config.sheetMuralId, "'Números TJMG'!A2:J400", 600);
    const meses = rows.map(montar).filter(Boolean) as MesNumeros[];
    meses.sort((a, b) => a.mes.localeCompare(b.mes));
    return { meses, exemplo: false };
  } catch (e) {
    return { meses: soSeNaoExiste(e), exemplo: false };
  }
}

const NOMES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export function rotuloMes(aaaamm: string, longo = false) {
  const [a, m] = aaaamm.split("-").map(Number);
  if (longo) {
    const L = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
    return `${L[m - 1]} de ${a}`;
  }
  return `${NOMES[m - 1]}/${String(a).slice(2)}`;
}
