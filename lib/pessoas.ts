import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet } from "./google";
import { chamar } from "./despachos";

/**
 * Ficha de cada pessoa: aba "Equipe" da planilha do mural (uma linha por pessoa).
 * A Setor · B Subsetor · C Nome · D Cargo · E Vínculo · F Coordena · G Atribuições · H Ramal · I E-mail · J WhatsApp ·
 * K Foto · L Ordem · M Apelido · N Dia · O Mês · P Na ausência · Q Perfil de acesso · R Não exibir aniversário ·
 * S Confirmado em · T Mensagem personalizada · U Mensagem aprovada em · V ID · W Observação
 *
 * A aba Acessos (login) continua sendo a lista de quem entra; o Apps Script (ação "pessoa") a mantém em sincronia
 * com a coluna "Perfil de acesso" da ficha.
 */

export type Ficha = {
  linha: number;
  id: string;
  setor: string;
  subsetor: string;
  nome: string;
  cargo: string;
  vinculo: string;
  coordena: boolean;
  atribuicoes: string;
  ramal: string;
  email: string;
  whatsapp: string;
  foto: string;
  ordem: string;
  apelido: string;
  dia: number;
  mes: number;
  ausencia: string;
  perfil: string;
  naoExibir: boolean;
  confirmado: string;
  msg: string;
  msgAprovada: string;
  obs: string;
  /** Substitutos em ordem (colunas X e Y da aba Equipe, 14/12/2026): veem e podem concluir as providências do titular. */
  substitutos: string[];
};

export const PERFIS = ["Juiz", "Juiz visitante", "Assessor", "Chefe de Secretaria", "Chefe de Contadoria", "Servidor", "Estagiário", "Colaborador", "Outros"];
export const SETORES = ["Juiz", "Gabinete", "Secretaria", "Contadoria", "CEJUSC", "Apoio", "Outros juízes", "Outros"];

const sim = (v = "") => /^(s|sim|x|1|true)$/i.test(v.trim());
export const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Fichas de exemplo do modo demonstração. */
function fichasExemplo(): Ficha[] {
  const base = { linha: 0, id: "", subsetor: "", vinculo: "", coordena: false, atribuicoes: "", ramal: "", email: "", whatsapp: "", foto: "", ordem: "", apelido: "", dia: 0, mes: 0, ausencia: "", naoExibir: true, confirmado: "", msg: "", msgAprovada: "", obs: "", substitutos: [] as string[] };
  return [
    { ...base, setor: "Juiz", nome: "Juiz(a) da unidade", cargo: "Juiz(a) de Direito", perfil: "Juiz" },
    { ...base, setor: "Gabinete", nome: "Assessor(a) (exemplo)", cargo: "Assessor(a) do Juiz", perfil: "Assessor" },
    { ...base, setor: "Secretaria", nome: "Servidora A (exemplo)", cargo: "Servidora", perfil: "Servidor" },
    { ...base, setor: "Secretaria", nome: "Servidor B (exemplo)", cargo: "Servidor", perfil: "Servidor" },
    { ...base, setor: "Secretaria", nome: "Servidor C (exemplo)", cargo: "Servidor", perfil: "Servidor" },
    { ...base, setor: "Contadoria", nome: "Chefe de Contadoria (exemplo)", cargo: "Chefe de Contadoria", perfil: "Chefe de Contadoria" },
    { ...base, setor: "CEJUSC", nome: "Conciliador(a) (exemplo)", cargo: "Conciliador(a)", perfil: "Servidor" },
    { ...base, setor: "Apoio", nome: "Chefe de Secretaria (exemplo)", cargo: "Chefe de Secretaria", perfil: "Chefe de Secretaria" },
  ];
}

export async function getFichas(revalidate = 60): Promise<Ficha[]> {
  if (!googleConfigured || !config.sheetMuralId) return demoMode ? fichasExemplo() : [];
  const rows = await readSheet(config.sheetMuralId, "Equipe!A2:Y400", revalidate);
  return rows
    .map((r, i) => {
      const c = (k: number) => (r[k] || "").trim();
      return {
        linha: i + 2,
        id: c(21),
        setor: c(0),
        subsetor: c(1),
        nome: c(2),
        cargo: c(3),
        vinculo: c(4),
        coordena: sim(c(5)),
        atribuicoes: c(6),
        ramal: c(7),
        email: c(8).toLowerCase(),
        whatsapp: c(9),
        foto: c(10),
        ordem: c(11),
        apelido: c(12),
        dia: Number(c(13)) || 0,
        mes: Number(c(14)) || 0,
        ausencia: c(15),
        perfil: c(16),
        naoExibir: sim(c(17)),
        confirmado: c(18),
        msg: c(19),
        msgAprovada: c(20),
        obs: c(22),
        substitutos: [c(23), c(24)].filter(Boolean),
      };
    })
    .filter((f) => f.nome);
}

/** Nome curto: o apelido, ou o primeiro nome. */
export const curto = (f: Pick<Ficha, "apelido" | "nome">) => f.apelido || f.nome.split(" ")[0];

export type Advogado = { email: string; nome: string; oab: string; incluido: string };

export async function getAdvogados(): Promise<Advogado[] | null> {
  if (!googleConfigured || !config.sheetMuralId) return [];
  try {
    const rows = await readSheet(config.sheetMuralId, "Advogados!A2:D1000", 0);
    return rows
      .map((r) => ({ email: (r[0] || "").trim().toLowerCase(), nome: (r[1] || "").trim(), oab: (r[2] || "").trim(), incluido: (r[3] || "").trim() }))
      .filter((a) => a.email.includes("@"));
  } catch {
    return null;
  }
}

/** Períodos de férias (aba Férias) de cada pessoa, casando o nome da aba com o apelido, o nome ou o primeiro nome. */
export function feriasDe<T extends { nome: string; inicio: string; fim: string }>(f: Ficha, todas: Ficha[], ferias: T[]): T[] {
  const chaves = new Set([semAcento(f.apelido), semAcento(f.nome)].filter(Boolean));
  const primeiro = semAcento(f.nome.split(" ")[0]);
  const primeiroUnico = todas.filter((o) => semAcento(o.nome.split(" ")[0]) === primeiro).length === 1;
  return ferias.filter((x) => {
    const n = semAcento(x.nome);
    return chaves.has(n) || (primeiroUnico && n === primeiro);
  });
}

type Res = { ok?: boolean; erro?: string; id?: string };
const falha: Res = { erro: "Não foi possível falar com a planilha agora. Tente de novo em instantes." };

export type CamposFicha = {
  setor: string; subsetor: string; nome: string; cargo: string; vinculo: string; coordena: string; atribuicoes: string;
  ramal: string; email: string; whatsapp: string; foto: string; ordem: string; apelido: string; dia: string; mes: string;
  ausencia: string; perfil: string; naoExibir: string; msg: string; obs: string; confirmar?: boolean;
};

export async function salvarFicha(id: string, f: CamposFicha, por: string) {
  return (await chamar<Res>({ acao: "pessoa", op: "salvar", id: id || undefined, f, por })) || falha;
}
export async function removerFicha(id: string) {
  return (await chamar<Res>({ acao: "pessoa", op: "remover", id })) || falha;
}
export async function gravarAdvogado(p: { op: "incluir" | "editar" | "remover"; email: string; emailAntigo?: string; nome?: string; oab?: string }) {
  return (await chamar<Res>({ acao: "advogado", ...p })) || falha;
}

/* ---------------- Setores (para o canal de providências) ---------------- */

/* "Juiz" passou a ser destino válido do canal (10/12): só ficam de fora "Outros juízes" e "Outros". */
const SETOR_FORA = /^(outros ju[ií]zes|outros)$/i;

/** Rótulos de destino por setor: "Setor" e "Setor/Subsetor" com gente cadastrada (sem juízes e sem "Outros"). */
export async function setoresProvidencia(): Promise<string[]> {
  if (demoMode) return ["Gabinete", "Juiz", "Secretaria/Cível", "Secretaria/Criminal", "Contadoria", "CEJUSC"];
  const fichas = await getFichas().catch(() => [] as Ficha[]);
  const out = new Set<string>();
  for (const f of fichas) {
    if (!f.setor || SETOR_FORA.test(f.setor)) continue;
    out.add(f.setor);
    if (f.subsetor) out.add(`${f.setor}/${f.subsetor}`);
  }
  return [...out].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Setores (rótulos) a que o e-mail logado pertence — a "fila do meu setor" das providências. */
export async function setoresDe(email: string): Promise<string[]> {
  if (demoMode) return ["Secretaria", "Secretaria/Criminal"];
  const e = email.trim().toLowerCase();
  if (!e) return [];
  const fichas = await getFichas().catch(() => [] as Ficha[]);
  const out = new Set<string>();
  for (const f of fichas) {
    if (f.email.trim().toLowerCase() !== e || !f.setor || SETOR_FORA.test(f.setor)) continue;
    out.add(f.setor);
    if (f.subsetor) out.add(`${f.setor}/${f.subsetor}`);
  }
  return [...out];
}

/** Os colegas que esta pessoa substitui, com a ordem (1º ou 2º substituto). */
export function titularesDe(nome: string, fichas: Ficha[]): { titular: Ficha; ordem: number }[] {
  const n = semAcento(nome);
  return fichas
    .map((f) => ({ titular: f, ordem: f.substitutos.findIndex((x) => semAcento(x) === n) + 1 }))
    .filter((x) => x.ordem > 0 && semAcento(x.titular.nome) !== n);
}

/** Se `nome` é substituto de `titular` (pelo nome da ficha). */
export function substitui(nome: string, titular: string, fichas: Ficha[]): boolean {
  return titularesDe(nome, fichas).some((x) => semAcento(x.titular.nome) === semAcento(titular));
}

/** Há algum substituto cadastrado? Enquanto não houver, a mesa mostra "disponível em breve". */
export const substitutosAtivos = (fichas: Ficha[]) => fichas.some((f) => f.substitutos.length > 0);
