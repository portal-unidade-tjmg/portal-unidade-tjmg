import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet, soSeNaoExiste } from "./google";
import { chamar } from "./despachos";
import { addDays, ymd } from "./datas";

/**
 * Notas pessoais e prazos da Minha mesa — o diário de cada um.
 * Ficam na aba "Notas pessoais" da planilha do mural; quem grava é o Apps Script
 * (ação "nota"), e cada pessoa só vê e mexe nas próprias notas.
 */

export type Nota = { id: string; em: string; texto: string; prazo: string; feita: boolean };

const memoria = new Map<string, Nota[]>();
function exemplo(email: string): Nota[] {
  if (!memoria.has(email)) {
    const h = ymd();
    memoria.set(email, [
      { id: "n1", em: "09/12/2026 08:10", texto: "Ligar para o cartório sobre a certidão do inventário.", prazo: h, feita: false },
      { id: "n2", em: "08/12/2026 17:40", texto: "Revisar a minuta da correição antes de sexta.", prazo: addDays(h, 2), feita: false },
      { id: "n3", em: "05/12/2026 10:00", texto: "Separar os autos para a reunião com o MP.", prazo: "", feita: true },
    ]);
  }
  return memoria.get(email)!;
}

export async function getNotas(email: string): Promise<Nota[]> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) return [...exemplo(email)];
  const e = email.trim().toLowerCase();
  if (!e) return [];
  let rows: string[][] = [];
  try {
    rows = await readSheet(config.sheetMuralId, "'Notas pessoais'!A2:F3000", 0);
  } catch (e) {
    return soSeNaoExiste(e); // aba ainda não criada
  }
  return rows
    .filter((r) => r[0] && (r[1] || "").trim().toLowerCase() === e)
    .map((r) => ({
      id: r[0].trim(),
      em: (r[2] || "").slice(0, 16),
      texto: r[3] || "",
      prazo: (r[4] || "").trim().slice(0, 10),
      feita: /^sim$/i.test((r[5] || "").trim()),
    }));
}

export async function gravarNota(
  op: "criar" | "alternar" | "apagar",
  email: string,
  d: { id?: string; texto?: string; prazo?: string },
): Promise<{ ok?: boolean; erro?: string }> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    const lista = exemplo(email);
    if (op === "criar") {
      if (!d.texto) return { erro: "Escreva a nota." };
      const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "").slice(0, 16);
      lista.unshift({ id: Math.random().toString(36).slice(2, 10), em: agora, texto: d.texto, prazo: d.prazo || "", feita: false });
      return { ok: true };
    }
    const n = lista.find((x) => x.id === d.id);
    if (!n) return { erro: "Nota não encontrada." };
    if (op === "alternar") {
      n.feita = !n.feita;
      return { ok: true };
    }
    memoria.set(email, lista.filter((x) => x.id !== d.id));
    return { ok: true };
  }
  const r = await chamar<{ ok?: boolean; erro?: string }>({ acao: "nota", op, email: email.trim().toLowerCase(), ...d });
  return r || { erro: "Não foi possível salvar agora. Tente de novo em alguns minutos." };
}
