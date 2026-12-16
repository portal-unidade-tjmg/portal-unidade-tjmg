import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet } from "./google";
import type { User } from "./user";
import { getUnidade } from "./unidade";

/** Quem é o magistrado: variável MAGISTRADO_EMAILS ou setor "Juiz" na aba Acessos. */
const FIXOS = (process.env.MAGISTRADO_EMAILS || "")
  .split(/[,;\s]+/)
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

/** Publicam avisos e fotos sem validação: cargos de Assessor e Chefe de Secretaria (aba Acessos)
 * e os nomes listados na aba Unidade ("Publicam avisos sem validação"). */
const CARGOS_PUBLICAM = /^(assessor|chefe de secretaria)/i;

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

type Linha = { email: string; nome: string; setor: string };

async function acessos(): Promise<Linha[]> {
  if (!googleConfigured || !config.sheetMuralId) return [];
  try {
    const rows = await readSheet(config.sheetMuralId, "Acessos!A2:C500", 120);
    return rows.map((r) => ({ email: sem(r[0] || ""), nome: (r[1] || "").trim(), setor: (r[2] || "").trim() }));
  } catch {
    return [];
  }
}

// Só no modo demonstração: DEMO_COMO="Nome" mostra o portal como esse servidor;
// DEMO_VISITANTE=1 mostra como juiz visitante (leitura).
const DEMO_COMO = demoMode ? (process.env.DEMO_COMO || "").trim() : "";
const DEMO_VISITANTE = demoMode && Boolean(process.env.DEMO_VISITANTE);

/** "Juiz" pleno na aba Acessos — NUNCA o "Juiz visitante" (leitura). */
const setorJuizPleno = (s: string) => /^ju[ií]z/i.test(s) && !/visitante/i.test(s);

export async function ehMagistrado(u: User): Promise<boolean> {
  if (DEMO_COMO || DEMO_VISITANTE) return false;
  if (demoMode || u.demo) return true;
  const e = u.email.toLowerCase();
  if (FIXOS.includes(e)) return true;
  return (await acessos()).some((l) => l.email === e && setorJuizPleno(l.setor));
}

/**
 * Juiz visitante: outro juiz cadastrado com o setor "Juiz visitante" na aba Acessos.
 * Vê tudo do dia a dia em leitura — mesa do magistrado, filas, canal, pauta, Raio-X,
 * Produtividade, Números — mas não altera nada e não vê as telas de administrador
 * (Pessoas, Usuários, Aniversários).
 */
export async function ehVisitante(u: User): Promise<boolean> {
  if (DEMO_VISITANTE) return true;
  if (DEMO_COMO || demoMode || u.demo) return false;
  const e = u.email.toLowerCase();
  if (FIXOS.includes(e)) return false;
  return (await acessos()).some((l) => l.email === e && /^ju[ií]z/i.test(l.setor) && /visitante/i.test(l.setor));
}

/** Administrador do portal (cadastra usuários): as contas de MAGISTRADO_EMAILS . */
export function ehAdmin(u: User): boolean {
  if (DEMO_COMO || DEMO_VISITANTE) return false;
  if (demoMode || u.demo) return true;
  return FIXOS.includes(u.email.toLowerCase());
}


/** Nome cadastrado (ou o do Google), papéis e se publica aviso sem validação. */
export async function perfil(u: User): Promise<{ nome: string; magistrado: boolean; chefia: boolean; publicaDireto: boolean; admin: boolean; visitante: boolean }> {
  const magistrado = await ehMagistrado(u);
  const visitante = !magistrado && (await ehVisitante(u));
  const linha = (await acessos()).find((l) => l.email === u.email.toLowerCase());
  const nome = DEMO_COMO || linha?.nome || (u.demo ? "Juiz(a) da unidade" : u.name);
  const n = sem(nome);
  const { publicamDireto } = await getUnidade();
  const publicaDireto = magistrado || CARGOS_PUBLICAM.test(linha?.setor || "") || publicamDireto.some((p) => n.startsWith(p));
  const chefia = !magistrado && !visitante && /chefe/i.test(linha?.setor || "") && !/contadoria/i.test(linha?.setor || "");
  return { nome, magistrado, chefia, publicaDireto, admin: ehAdmin(u), visitante };
}

/**
 * Raio-X da comarca.
 * - Veem: todo juiz (MAGISTRADO_EMAILS ou setor "Juiz" na aba Acessos), o assessor do juiz e a Chefe de Secretaria.
 * - Atribuem processos: os juízes e a Chefe de Secretaria.
 * - Enviam a rodada: o juiz administrador e a Chefe de Secretaria.
 */
export async function acessoRaioX(u: User): Promise<{ ver: boolean; enviar: boolean; atribuir: boolean }> {
  if (ehAdmin(u)) return { ver: true, enviar: true, atribuir: true };
  if (await ehVisitante(u)) return { ver: true, enviar: false, atribuir: false };
  if (DEMO_COMO) return { ver: false, enviar: false, atribuir: false };
  if (demoMode || u.demo) return { ver: true, enviar: true, atribuir: true };
  if (await ehMagistrado(u)) return { ver: true, enviar: false, atribuir: true };
  const { getFichas } = await import("./pessoas");
  const e = u.email.toLowerCase();
  const f = (await getFichas().catch(() => [])).find((x) => x.email === e);
  const linha = (await acessos()).find((l) => l.email === sem(e));
  const assessorJuiz = Boolean(f && /^assessor/i.test(f.perfil) && /^gabinete$/i.test(f.setor) && !f.subsetor);
  const cargo = `${f?.cargo || ""} ${f?.perfil || ""} ${linha?.setor || ""}`;
  const chefeSec = /chefe de secretaria/i.test(cargo);
  return { ver: assessorJuiz || chefeSec, enviar: chefeSec, atribuir: chefeSec };
}

/**
 * Assessor do juiz: a mesma regra do Raio-X e da Pauta — perfil "Assessor" (ou cargo "Assessor(a) do Juiz") no
 * Gabinete, sem subsetor (assessores de outros juízes têm subsetor). Vê as providências da unidade inteira (15/12/2026).
 */
export async function ehAssessorDoJuiz(u: User): Promise<boolean> {
  if (DEMO_VISITANTE || (demoMode && !DEMO_COMO)) return false;
  const { getFichas } = await import("./pessoas");
  const e = u.email.trim().toLowerCase();
  const f = (await getFichas().catch(() => [])).find((x) => (DEMO_COMO ? x.nome === DEMO_COMO : x.email === e));
  return Boolean(f && (/^assessor/i.test(f.perfil) || /^assessora? d[oe] ju[ií]z/i.test(f.cargo)) && /^gabinete$/i.test(f.setor) && !f.subsetor && !/visitante/i.test(f.perfil));
}

/**
 * Quem trabalha na mesa do juiz: os e-mails (ou nomes completos) do campo "Trabalham na mesa do juiz" da aba Unidade.
 * Vê tudo e age — confere, finaliza, reabre, atribui, cancela, edita, valida avisos e mexe nas anotações dele; só não
 * marca "Assinado". Vale para quem está na aba Acessos (nunca pelo nome da conta Google): sair de lá tira o acesso.
 */
export async function auxiliaOJuiz(u: User): Promise<boolean> {
  if (DEMO_VISITANTE || (demoMode && !DEMO_COMO)) return false;
  if (DEMO_COMO) return DEMO_COMO === "Assessor(a) (exemplo)";
  const { naMesaDoJuiz } = await getUnidade();
  if (!naMesaDoJuiz.length) return false;
  const l = (await acessos()).find((x) => x.email === u.email.trim().toLowerCase());
  return Boolean(l && !/^ju[ií]z/i.test(l.setor) && naMesaDoJuiz.some((n) => n === l.email || n === sem(l.nome)) && (await juizTitular()));
}

/**
 * O juiz dono da mesa: as contas de MAGISTRADO_EMAILS ou, sem ela, o único "Juiz" da aba Acessos. Com dois juízes
 * plenos e sem a variável não há como saber de quem é a mesa: devolve null e ninguém entra nela.
 */
export async function juizTitular(): Promise<{ emails: string[]; nome: string; eh: (n: string) => boolean } | null> {
  const l = await acessos();
  const juizes = l.filter((x) => setorJuizPleno(x.setor));
  const emails = demoMode ? ["demo-juiz"] : FIXOS.length ? FIXOS : juizes.length === 1 ? [juizes[0].email] : [];
  if (!emails.length) return null;
  const nome = l.find((x) => emails.includes(x.email))?.nome || "Juiz(a) da unidade";
  return { emails, nome, eh: await ehMeuNome({ email: emails[0] } as User, nome) };
}

/**
 * Todos os nomes com que o juiz logado pode aparecer como destinatário de uma providência: o do perfil, os da
 * aba Acessos e o da ficha (aba Equipe) com o e-mail dele — para o administrador, com qualquer e-mail de
 * MAGISTRADO_EMAILS. Comparação sem acento, para o pedido não se perder por diferença de grafia entre as abas.
 */
export async function ehMeuNome(u: User, nome: string): Promise<(n: string) => boolean> {
  const e = u.email.trim().toLowerCase();
  const emails = new Set(FIXOS.includes(e) ? [...FIXOS, e] : [e]);
  const nomes = new Set([sem(nome)]);
  if (!demoMode) {
    const { getFichas } = await import("./pessoas");
    const [linhas, fichas] = await Promise.all([acessos(), getFichas().catch(() => [])]);
    for (const l of [...linhas, ...fichas]) if (emails.has(l.email.trim().toLowerCase())) nomes.add(sem(l.nome));
  }
  nomes.delete("");
  return (n) => nomes.has(sem(n));
}

/**
 * Quem vê cada painel de produtividade.
 * - Gabinete: juiz titular (administrador) e assessor do juiz.
 * - Secretaria: juiz, Chefe de Secretaria e assessor do juiz.
 * - Oficiais de justiça: juiz, Chefe de Contadoria e assessor do juiz.
 * "Assessor do juiz" = ficha (tela Pessoas) com perfil Assessor no setor Gabinete e sem subsetor
 * (assessores de outros juízes recebem um subsetor).
 */
export async function paineisProdutividade(u: User): Promise<{ gabinete: boolean; secretaria: boolean; oficiais: boolean }> {
  if (ehAdmin(u)) return { gabinete: true, secretaria: true, oficiais: true };
  if (await ehVisitante(u)) return { gabinete: true, secretaria: true, oficiais: true };
  if (DEMO_COMO || demoMode || u.demo) return { gabinete: false, secretaria: false, oficiais: false };
  const { getFichas } = await import("./pessoas");
  const e = u.email.toLowerCase();
  const f = (await getFichas().catch(() => [])).find((x) => x.email === e);
  const linha = (await acessos()).find((l) => l.email === e);
  const assessorJuiz = Boolean(f && /^assessor/i.test(f.perfil) && /^gabinete$/i.test(f.setor) && !f.subsetor);
  const cargo = `${f?.cargo || ""} ${f?.perfil || ""} ${linha?.setor || ""}`;
  const chefeSec = /chefe de secretaria/i.test(cargo);
  const chefeCont = /chefe de contadoria/i.test(cargo);
  return { gabinete: assessorJuiz, secretaria: assessorJuiz || chefeSec, oficiais: assessorJuiz || chefeCont };
}
