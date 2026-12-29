import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
import { JWT } from "google-auth-library";
import { config } from "./config";

let client: JWT | null = null;

function getClient() {
  if (!client) {
    client = new JWT({
      email: config.saEmail,
      key: config.saKey,
      scopes: [
        "https://www.googleapis.com/auth/spreadsheets.readonly",
      ],
    });
  }
  return client;
}

/**
 * Cliente de ESCRITA, usado só na planilha do plantão (29/12/2026). A conta do Portal só consegue gravar onde for
 * editora: na planilha do Mural ela é leitora, e lá toda gravação continua passando pelo Apps Script.
 */
let clienteEscrita: JWT | null = null;
function getClienteEscrita() {
  if (!clienteEscrita) clienteEscrita = new JWT({ email: config.saEmail, key: config.saKey, scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  return clienteEscrita;
}

/**
 * Grava a situação (coluna H) e, se vier, a observação (coluna I) de uma linha da aba Expedientes do plantão.
 * Antes confere, lendo na hora, se a linha ainda é do mesmo processo (e, se pedido, da mesma comarca).
 * Valores gravados como texto puro (RAW): nada do que a pessoa digita vira fórmula.
 */
export async function gravarSituacaoPlantao(sheetId: string, d: { linha: number; processo: string; situacao: string; obs?: string; comarca?: string; por?: string; movimento?: string }): Promise<{ ok?: true; erro?: string }> {
  const { token } = await getClienteEscrita().getAccessToken();
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/`;
  const h = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const lido = await fetch(`${base}${encodeURIComponent(`Expedientes!B${d.linha}:H${d.linha}`)}`, { headers: h, cache: "no-store" });
  if (!lido.ok) throw new Error(`Google ${lido.status}`);
  const r = ((await lido.json()) as { values?: string[][] }).values?.[0] || [];
  const dig = (x: string) => (x || "").replace(/\D/g, "");
  if (!dig(r[0]) || dig(r[0]) !== dig(d.processo)) return { erro: "A planilha mudou desde que a página foi aberta. Atualize a página e tente de novo." };
  if (d.comarca && (r[2] || "").trim() !== d.comarca) return { erro: `Pelo Portal só se altera expediente de ${d.comarca}. Os demais, direto na planilha.` };
  const alvo = d.obs === undefined ? `Expedientes!H${d.linha}` : `Expedientes!H${d.linha}:I${d.linha}`;
  const res = await fetch(`${base}${encodeURIComponent(alvo)}?valueInputOption=RAW`, { method: "PUT", headers: h, cache: "no-store", body: JSON.stringify({ values: [d.obs === undefined ? [d.situacao] : [d.situacao, d.obs]] }) });
  if (!res.ok) throw new Error(`Google ${res.status}`);
  // Histórico do plantão: uma linha por movimentação feita pelo Portal, na aba "Histórico" da própria planilha.
  // Se a aba não existir (ou não der para gravar), a movimentação vale do mesmo jeito; só não entra no histórico.
  const de = (r[6] || "").trim();
  if (de !== d.situacao || d.movimento) {
    const quando = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date()).replace(", ", " ");
    await fetch(`${base}${encodeURIComponent("'Histórico'!A:G")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { method: "POST", headers: h, cache: "no-store", body: JSON.stringify({ values: [[quando, r[0], d.movimento || "Situação", de, d.situacao, d.por || "", "Portal"]] }) }).catch(() => null);
  }
  planilhaMudou();
  return { ok: true };
}

async function gget<T>(url: string, revalidate: number): Promise<T> {
  const { token } = await getClient().getAccessToken();
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`Google ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

export type CalEvent = {
  id: string;
  summary?: string;
  start: { date?: string; dateTime?: string };
  end: { date?: string; dateTime?: string };
  status?: string;
};

/*
 * Leitura segura da planilha (16/12/2026). O Google aceita 60 leituras por minuto para o site inteiro; acima disso,
 * recusa, e a tela mostrava zero como se não houvesse nada. Agora:
 * 1. as leituras "na hora" (revalidate 0) são divididas por todos durante FATIA segundos, e qualquer gravação pelo
 *    site as descarta na mesma hora;
 * 2. se o Google falhar, vale a última leitura boa (até uma hora), e a página diz de que horas ela é;
 * 3. sem nenhuma leitura guardada, o erro sobe: a aba mostra "–", nunca zero (ver `faltou`, em lib/resumoAbas).
 */
const FATIA = 30;
const GUARDA = 600; // a última leitura boa é guardada em fatias de 10 minutos
const ETIQUETA = "planilha";
type Guardada = { em: number; rows: string[][] };

/** Grava (com valor) ou recupera (sem valor) a última leitura boa. A mesma função nos dois casos: faz parte da chave. */
const ultima = (url: string, fatia: number, valor?: Guardada) =>
  unstable_cache(async (): Promise<Guardada> => { if (!valor) throw new Error("sem leitura guardada"); return valor; }, ["ultima-leitura", url, String(fatia)], { revalidate: 3600 })();

/** Hora da leitura mais antiga usada neste pedido, quando o Google não respondeu. */
const velhas = cache((): { em: number } => ({ em: 0 }));
export const leituraGuardadaDe = () => velhas().em;

const emAndamento = new Map<string, Promise<string[][]>>();
const direta = new AsyncLocalStorage<boolean>();

/** Para quem vai gravar a partir do que leu: lê na hora, sem cópia guardada. null = não deu para ler; não grave. */
export async function aoVivo<T>(ler: () => Promise<T>): Promise<T | null> {
  try { return await direta.run(true, ler); } catch { return null; }
}
export const SEM_LEITURA = "Não foi possível ler a planilha agora. Nada foi alterado; tente de novo em um minuto.";

/** Depois de gravar: a próxima leitura busca na planilha. */
export function planilhaMudou() {
  emAndamento.clear();
  try { revalidateTag(ETIQUETA, { expire: 0 }); } catch { /* fora de uma ação */ }
}

/** A aba ainda não foi criada na planilha (não é falha de leitura). */
export const abaNaoExiste = (e: unknown) => /Unable to parse range/i.test(String((e as Error)?.message || e));
/** Para o catch das leituras: aba que ainda não existe é lista vazia; qualquer outra falha sobe. */
export function soSeNaoExiste(e: unknown): never[] {
  if (abaNaoExiste(e)) return [];
  throw e;
}

/**
 * Listas das setas de uma aba que é TABELA do Google Planilhas: nome da coluna → opções. As opções ficam nas
 * propriedades das colunas da tabela, não nas células. Só leitura (o mesmo escopo das demais leituras).
 */
export async function readListasDaTabela(sheetId: string, aba: string, revalidate = 60): Promise<Record<string, string[]>> {
  type Tabelas = { sheets?: { properties?: { title?: string }; tables?: { columnProperties?: { columnName?: string; dataValidationRule?: { condition?: { type?: string; values?: { userEnteredValue?: string }[] } } }[] }[] }[] };
  const r = await gget<Tabelas>(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=${encodeURIComponent("sheets.properties.title,sheets.tables.columnProperties")}`, direta.getStore() ? 0 : revalidate);
  const out: Record<string, string[]> = {};
  for (const c of r.sheets?.find((x) => x.properties?.title === aba)?.tables?.[0]?.columnProperties || []) {
    const cond = c.dataValidationRule?.condition;
    if (c.columnName && cond?.type === "ONE_OF_LIST") out[c.columnName] = (cond.values || []).map((v) => (v.userEnteredValue || "").trim()).filter(Boolean);
  }
  return out;
}

export async function readSheet(sheetId: string, range: string, revalidate = 300): Promise<string[][]> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`;
  const buscar = async () => (await gget<{ values?: string[][] }>(url, revalidate)).values || [];
  if (direta.getStore()) return (await gget<{ values?: string[][] }>(url, 0)).values || [];
  const agora = Date.now();
  const fatiaG = Math.floor(agora / 1000 / GUARDA);
  let leu = false;
  try {
    let p = emAndamento.get(url);
    if (!p) {
      p = revalidate > 0
        ? buscar().then((r) => { leu = true; return r; })
        : unstable_cache(async () => { const r = await buscar(); leu = true; return r; }, ["leitura", url, String(Math.floor(agora / 1000 / FATIA))], { revalidate: FATIA * 2, tags: [ETIQUETA] })();
      emAndamento.set(url, p);
      const tirar = () => { if (emAndamento.get(url) === p) emAndamento.delete(url); };
      p.then(tirar, tirar);
    }
    const rows = await p;
    if (leu) await ultima(url, fatiaG, { em: agora, rows }).catch(() => null);
    return rows.slice();
  } catch (e) {
    if (abaNaoExiste(e)) throw e;
    console.error(`Leitura da planilha falhou (${range}): ${String((e as Error)?.message || e).slice(0, 160)}`);
    for (let k = 0; k <= 6; k++) {
      const g = await ultima(url, fatiaG - k).catch(() => null);
      if (!g) continue;
      const v = velhas();
      v.em = v.em ? Math.min(v.em, g.em) : g.em;
      return g.rows.slice();
    }
    throw e;
  }
}
