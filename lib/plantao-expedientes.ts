import "server-only";
import { demoMode, googleConfigured } from "./config";
import { gravarSituacaoPlantao, planilhaMudou, readListasDaTabela, readSheet } from "./google";
import { chamar } from "./despachos";
import { semAcento } from "./pessoas";

/**
 * Expedientes do plantão da microrregião (29/12/2026). O Portal é ESPELHO, só de leitura: quem lança e etiqueta
 * continua na planilha do plantão (servidores e magistrados de outras comarcas não têm acesso ao Portal).
 *
 * Aba "Expedientes", dados a partir da linha 7:
 * A Data de entrada | B Processo (CNJ) | C Tipo de urgência | D Comarca responsável | E Magistrado | F Setor |
 * G Servidor designado | H Situação | I Observação da equipe | J Sistema
 *
 * Sigilo: só número do processo, tipo de urgência, comarca, setor e situação saem para a tela. A observação é texto
 * livre e só chega a quem é o designado ou o magistrado da própria linha.
 */
/** Recurso opcional, desligado de fábrica: só existe quando a unidade informa a planilha do plantão (variável PLANTAO_SHEET_ID). */
export const PLANTAO_SHEET_ID = process.env.PLANTAO_SHEET_ID || "";
export const plantaoLigado = demoMode || Boolean(PLANTAO_SHEET_ID);
export const PLANTAO_URL = PLANTAO_SHEET_ID ? `https://docs.google.com/spreadsheets/d/${PLANTAO_SHEET_ID}/edit` : "https://docs.google.com/spreadsheets/";
export const PLANTAO_NOME = process.env.PLANTAO_NOME || "Plantão regional";

export type Expediente = {
  linha: number; entrada: string; processo: string; urgencia: string; comarca: string; magistrado: string;
  setor: string; servidor: string; situacao: string; obs: string; sistema: string; incompleto: boolean;
};

/** Situações da planilha. Sem situação conta como em aberto (regra do guia do plantão). */
export const emAberto = (e: Expediente) => !/^finalizad/i.test(e.situacao);
export const paraAssinar = (e: Expediente) => /^para assinatura/i.test(e.situacao);
export const aguardaDevolucao = (e: Expediente) => /devolu[cç][aã]o/i.test(e.situacao);

/** 20 dígitos do CNJ com a pontuação padrão; o que não tiver 20 dígitos sai como foi digitado. */
function cnj(v: string) {
  const d = v.replace(/\D/g, "");
  return d.length === 20 ? `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d.slice(13, 14)}.${d.slice(14, 16)}.${d.slice(16)}` : v.trim();
}

const DEMO: Expediente[] = [
  ["28/12/2026", "5000101-11.2026.8.13.0000", "Medida protetiva", "Comarca Alfa", "Henrique Prado Exemplo", "Gabinete", "Marina Costa Alves", "Para assinatura", "", "PJe"],
  ["28/12/2026", "5000102-22.2026.8.13.0000", "Flagrante", "Comarca Alfa", "Henrique Prado Exemplo", "Secretaria", "Paulo Reis Lima", "Em andamento", "", "PJe"],
  ["28/12/2026", "5000103-33.2026.8.13.0000", "Saúde", "Comarca Beta", "Laura Mota Exemplo", "Secretaria", "Carla Souza Nunes", "Aguardando resposta", "14h20: hospital acionado. Falta confirmar a vaga.", "PJe"],
  ["29/12/2026", "5000104-44.2026.8.13.0000", "Liberdade ou soltura", "Comarca Alfa", "Henrique Prado Exemplo", "Secretaria", "Paulo Reis Lima", "Aguardando devolução à vara de origem", "", "SEEU"],
  ["29/12/2026", "5000105-55.2026.8.13.0000", "Busca e apreensão", "Comarca Gama", "Laura Mota Exemplo", "Oficial de justiça", "", "Pendente", "", "PJe"],
  ["29/12/2026", "5000106-66.2026.8.13.0000", "Família e alimentos", "Comarca Alfa", "Henrique Prado Exemplo", "Gabinete", "Marina Costa Alves", "Pendente", "", "PJe"],
  ["27/12/2026", "5000107-77.2026.8.13.0000", "Habeas corpus", "Regional SEEU", "Laura Mota Exemplo", "Equipe SEEU", "Carla Souza Nunes", "Finalizado", "", "SEEU"],
].map((c, i) => linhaDe(c, i + 7));

// Demonstração: o que for lançado ou atualizado fica na memória do servidor, para a tela responder como a de verdade.
const g = globalThis as unknown as { __plantao?: Expediente[] };
const demo = () => (g.__plantao ||= DEMO.map((e) => ({ ...e })));
const escalaDemo = () => ((globalThis as unknown as { __plantaoEscala?: string[] }).__plantaoEscala ||= ["Marina Costa Alves", "Paulo Reis Lima", "Carla Souza Nunes"]);

function linhaDe(c: string[], linha: number): Expediente {
  const t = (i: number) => (c[i] || "").trim();
  const e = { linha, entrada: t(0), processo: cnj(t(1)), urgencia: t(2), comarca: t(3), magistrado: t(4), setor: t(5), servidor: t(6), situacao: t(7), obs: t(8), sistema: t(9), incompleto: false };
  // Mesmos campos obrigatórios que a planilha pinta de coral (a observação é opcional).
  e.incompleto = !e.entrada || t(1).replace(/\D/g, "").length !== 20 || !e.urgencia || !e.comarca || !e.magistrado || !e.setor || !e.servidor || !e.situacao || !e.sistema;
  return e;
}

/** Todos os expedientes lançados (linhas com número de processo). Erro de leitura sobe para quem chamou. */
export async function getExpedientesPlantao(): Promise<Expediente[]> {
  if (demoMode || !googleConfigured) return demo();
  // Leitura "na hora" (0): dividida por todos durante 30 s e descartada assim que o Portal grava, para a tela já voltar atualizada.
  const linhas = await readSheet(PLANTAO_SHEET_ID, "Expedientes!A7:J1000", 0);
  return linhas.map((c, i) => linhaDe(c, i + 7)).filter((e) => e.processo);
}

const pedacos = (n: string) => semAcento(n).toLowerCase().split(/[^a-z]+/).filter((p) => p.length > 2 && !["dos", "das"].includes(p));

/**
 * A planilha usa nomes curtos ("Maria Lima") e o Portal, o nome da aba Acessos ou da ficha ("Maria Souza Lima"),
 * e vice-versa para o juiz. É a mesma pessoa quando todos os pedaços do nome mais curto estão no mais longo,
 * com pelo menos dois pedaços. Nome de um pedaço só ("Meilúcia") vale pelo primeiro nome.
 */
export function mesmaPessoa(naPlanilha: string, noPortal: string): boolean {
  const a = pedacos(naPlanilha), b = pedacos(noPortal);
  if (!a.length || !b.length) return false;
  const [curto, longo] = a.length <= b.length ? [a, b] : [b, a];
  if (curto.length === 1) return curto[0] === longo[0];
  return curto[0] === longo[0] && curto.every((p) => longo.includes(p));
}

export type MeuPlantao = { participa: boolean; minhas: Expediente[]; assinar: Expediente[] };

/**
 * O que é da pessoa no plantão. Participa quem aparece como servidor designado ou magistrado em alguma linha.
 * `nomes`: os nomes pelos quais o Portal conhece a pessoa (aba Acessos e ficha).
 */
export function meuPlantao(lista: Expediente[], nomes: string[]): MeuPlantao {
  const sou = (n: string) => !!n && nomes.some((x) => x && mesmaPessoa(n, x));
  const comigo = lista.filter((e) => sou(e.servidor));
  const meusComoJuiz = lista.filter((e) => sou(e.magistrado));
  return {
    participa: comigo.length > 0 || meusComoJuiz.length > 0,
    minhas: comigo.filter(emAberto),
    assinar: meusComoJuiz.filter(paraAssinar),
  };
}

export type Escala = { servidores: string[]; magistrados: string[] };

/** Quem está na escala: as listas de nomes da aba "Início" da planilha (Minhas pendências e Para assinatura). */
export async function getEscalaPlantao(): Promise<Escala> {
  if (demoMode || !googleConfigured) return { servidores: escalaDemo(), magistrados: ["Henrique Prado Exemplo", "Laura Mota Exemplo"] };
  const linhas = await readSheet(PLANTAO_SHEET_ID, "'Início'!A1:C65", 300);
  const out: Escala = { servidores: [], magistrados: [] };
  let alvo: string[] | null = null;
  for (const l of linhas) {
    const t = l.map((c) => (c || "").trim()).filter(Boolean);
    const cab = t.join(" ");
    if (/minhas pend[eê]ncias.*escolha/i.test(cab)) { alvo = out.servidores; continue; }
    if (/para assinatura.*magistrado/i.test(cab)) { alvo = out.magistrados; continue; }
    if (!t.length || /^(pend[eê]ncias|expedientes) por|voltar ao in[ií]cio/i.test(cab)) { alvo = null; continue; }
    if (alvo) alvo.push(...t);
  }
  return out;
}

export type AcessoPlantao = {
  ve: boolean; juiz: boolean; nomes: string[]; lista: Expediente[] | null; meu: MeuPlantao;
  /** Está na escala (pode lançar e atualizar). */ naEscala: boolean;
  /** Cuida da escala: juiz administrador, chefia de gabinete e chefia de secretaria. */ gestor: boolean;
  /** Chefia de secretaria: botão de cadastro em destaque na tela do Plantão. */ facil: boolean;
  /** Apoio do juiz no plantão: vê e faz o que o juiz administrador faz, menos os atos de juiz ("Assinei"). */ apoio: boolean;
};

/**
 * Quem vê o plantão no Portal: o juiz titular, quem cuida da escala e quem está nela (lista "Servidor designado" da
 * planilha, listas da aba Início ou alguma linha). Os demais não veem página, linha no Início nem item de menu.
 * `lista: null` = a planilha não pôde ser lida.
 */
/**
 * Apoio do juiz no plantão (opcional): pessoas com o mesmo acesso dele ao Plantão — consultas, lançamento, atualização,
 * escala e observações da comarca —, sem os atos de juiz. Variável PLANTAO_APOIO: nomes completos, como estão na aba
 * Acessos, separados por ponto e vírgula. Vazia = ninguém.
 */
const PLANTAO_APOIO = (process.env.PLANTAO_APOIO || "").split(";").map((x) => x.trim()).filter(Boolean);

export async function acessoPlantao(u: { email: string; demo?: boolean }): Promise<AcessoPlantao> {
  if (!plantaoLigado) return { ve: false, juiz: false, nomes: [], lista: null, meu: { participa: false, minhas: [], assinar: [] }, naEscala: false, gestor: false, facil: false, apoio: false };
  const [{ perfil }, { getFichas }] = await Promise.all([import("./papel"), import("./pessoas")]);
  const eu = await perfil(u as Parameters<typeof perfil>[0]);
  const fichas = await getFichas().catch(() => []);
  const f = demoMode ? fichas.find((x) => x.nome === eu.nome) : fichas.find((x) => x.email && x.email.trim().toLowerCase() === u.email.trim().toLowerCase());
  // Só nomes completos (aba Acessos e ficha). O apelido fica fora: um primeiro nome sozinho casaria com mais de uma pessoa da escala.
  const nomes = [eu.nome, f?.nome || ""].filter(Boolean);
  // Demonstração: o juiz de exemplo e a primeira servidora de exemplo "são" quem entrou, para a tela ter o que mostrar.
  if (demoMode && process.env.DEMO_PLANTAO !== "fora" && !eu.chefia) nomes.push(eu.magistrado ? "Henrique Prado Exemplo" : "Marina Costa Alves");
  const vazio: MeuPlantao = { participa: false, minhas: [], assinar: [] };
  let lista: Expediente[] | null = null, escala: Escala = { servidores: [], magistrados: [] }, daTabela: string[] = [];
  try {
    [lista, escala, daTabela] = await Promise.all([getExpedientesPlantao(), getEscalaPlantao().catch(() => ({ servidores: [], magistrados: [] })), getListasPlantao().then((l) => l?.servidor || []).catch(() => [])]);
  } catch { lista = null; }
  const meu = lista ? meuPlantao(lista, nomes) : vazio;
  const naEscala = eu.magistrado || meu.participa || [...escala.servidores, ...escala.magistrados, ...daTabela].some((n) => nomes.some((x) => mesmaPessoa(n, x)));
  const chefeGabinete = Boolean(f && f.coordena && /^gabinete$/i.test(f.setor) && !f.subsetor);
  // (demonstração: DEMO_PLANTAO=gabinete faz de quem entrou a chefia de gabinete, para conferir a tela)
  const apoio = !eu.magistrado && nomes.some((x) => PLANTAO_APOIO.some((n) => mesmaPessoa(n, x)));
  const gestor = eu.magistrado || eu.chefia || chefeGabinete || apoio || (demoMode && process.env.DEMO_PLANTAO === "gabinete");
  return { ve: gestor || naEscala, juiz: eu.magistrado, nomes, lista, meu, naEscala: naEscala || apoio, gestor, facil: eu.chefia, apoio };
}

/** Como a comarca da unidade está escrita na coluna "Comarca responsável" da planilha (variável PLANTAO_COMARCA). */
export const COMARCA_DAQUI = process.env.PLANTAO_COMARCA || "Comarca Alfa";

export type ListasPlantao = { urgencia: string[]; magistrado: string[]; setor: string[]; servidor: string[]; situacao: string[]; sistema: string[] };

const LISTAS_DEMO: ListasPlantao = {
  urgencia: ["Busca e apreensão", "Custódia", "Execução penal", "Família e alimentos", "Flagrante", "Habeas corpus", "Infância e juventude", "Liberdade ou soltura", "Mandado de segurança", "Medida protetiva", "Outra urgência", "Prisão cautelar", "Saúde", "Tutela cível"],
  magistrado: ["Henrique Prado Exemplo", "Laura Mota Exemplo"],
  setor: ["Gabinete", "Secretaria", "Magistrado", "Distribuição", "Equipe SEEU", "Oficial de justiça"],
  servidor: ["Marina Costa Alves", "Paulo Reis Lima", "Carla Souza Nunes"],
  situacao: ["Pendente", "Em andamento", "Aguardando resposta", "Para assinatura", "Aguardando devolução à vara de origem", "Finalizado"],
  sistema: ["PJe", "SEEU", "eproc"],
};

const COLUNAS: Record<keyof ListasPlantao, string> = { urgencia: "Tipo de urgência", magistrado: "Magistrado", setor: "Setor", servidor: "Servidor designado", situacao: "Situação", sistema: "Sistema" };

/**
 * As opções de cada campo, as mesmas das setas da planilha. A aba Expedientes é uma tabela do Google: o Portal lê
 * as listas das colunas direto dela (só leitura). `null` = não deu para ler (planilha não compartilhada com o Portal).
 * Em demonstração, a lista de servidores acompanha a escala guardada na memória.
 */
export async function getListasPlantao(): Promise<ListasPlantao | null> {
  if (demoMode || !googleConfigured) return { ...LISTAS_DEMO, servidor: escalaDemo() };
  const t = await readListasDaTabela(PLANTAO_SHEET_ID, "Expedientes").catch(() => null);
  if (!t) return null;
  return Object.fromEntries(Object.entries(COLUNAS).map(([k, col]) => [k, t[col] || []])) as ListasPlantao;
}

type Resposta = { ok?: boolean; erro?: string; linha?: number; repetido?: boolean };
const SEM_SCRIPT: Resposta = { erro: "Não foi possível gravar na planilha do plantão agora. Lance direto na planilha e avise a chefia." };
export type NovoExpediente = { entrada: string; processo: string; urgencia: string; magistrado: string; setor: string; servidor: string; situacao: string; obs: string; sistema: string; outroPedido?: boolean };

/** Grava na planilha pelo Apps Script (ação "plantao"). Em demonstração, na memória. As regras valem de novo no script. */
export async function lancarExpediente(d: NovoExpediente): Promise<Resposta> {
  if (!(demoMode || !googleConfigured)) return (await chamar<Resposta>({ acao: "plantao", op: "lancar", ...d })) || SEM_SCRIPT;
  const l = demo(), dig = d.processo.replace(/\D/g, "");
  const igual = l.find((e) => e.processo.replace(/\D/g, "") === dig && emAberto(e));
  if (igual && !d.outroPedido) return { erro: `Este processo já tem expediente em aberto na linha ${igual.linha} da planilha. Atualize a linha existente ou marque "é outro pedido no mesmo processo".`, repetido: true, linha: igual.linha };
  const linha = Math.max(6, ...l.map((e) => e.linha)) + 1;
  const [a, m, dia] = d.entrada.split("-");
  l.push(linhaDe([`${dia}/${m}/${a}`, d.processo, d.urgencia, COMARCA_DAQUI, d.magistrado, d.setor, d.servidor, d.situacao, d.obs, d.sistema], linha));
  return { ok: true, linha };
}

export async function atualizarExpediente(d: { linha: number; processo: string; situacao: string; obs?: string; qualquerComarca?: boolean; por?: string; movimento?: string }): Promise<Resposta> {
  if (!(demoMode || !googleConfigured)) {
    // 1º: o Portal grava direto na planilha do plantão (a conta dele precisa poder editar a planilha).
    try {
      const r = await gravarSituacaoPlantao(PLANTAO_SHEET_ID, { linha: d.linha, processo: d.processo, situacao: d.situacao, obs: d.obs, comarca: d.qualquerComarca ? undefined : COMARCA_DAQUI, por: d.por, movimento: d.movimento });
      return r.ok ? { ok: true, linha: d.linha } : { erro: r.erro };
    } catch { /* sem permissão de edição: tenta pelo Apps Script */ }
    const r = await chamar<Resposta>({ acao: "plantao", op: "atualizar", linha: d.linha, processo: d.processo, situacao: d.situacao, obs: d.obs });
    if (r?.ok) return r;
    return { erro: "O Portal não conseguiu gravar na planilha do plantão: a conta do Portal não tem permissão de edição nela. Atualize direto na planilha e avise o juiz administrador." };
  }
  const e = demo().find((x) => x.linha === d.linha);
  if (!e || e.processo.replace(/\D/g, "") !== d.processo.replace(/\D/g, "")) return { erro: "A planilha mudou desde que a página foi aberta. Atualize a página e tente de novo." };
  if (!d.qualquerComarca && e.comarca !== COMARCA_DAQUI) return { erro: `Pelo Portal só se altera expediente de ${COMARCA_DAQUI}. Os demais, direto na planilha.` };
  if (e.situacao !== d.situacao || d.movimento) historicoDemo().push({ quando: agoraBR(), processo: e.processo, movimento: d.movimento || "Situação", de: e.situacao, para: d.situacao, por: d.por || "" });
  e.situacao = d.situacao;
  if (d.obs !== undefined) e.obs = d.obs;
  return { ok: true, linha: e.linha };
}

/** Como a planilha escreve os nomes: primeiro e último ("Maria Souza Lima" → "Maria Lima"). */
export function nomeDeEscala(nome: string) {
  if (/\(exemplo\)/i.test(nome)) return nome.trim(); // fichas de demonstração
  const p = nome.trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : p[0] || "";
}

/** Inclui ou retira um nome da lista "Servidor designado" da planilha (pelo Apps Script, que altera a tabela). */
export async function gravarEscala(op: "incluirEscala" | "retirarEscala", nome: string): Promise<Resposta> {
  if (!(demoMode || !googleConfigured)) {
    const r = (await chamar<Resposta>({ acao: "plantao", op, nome })) || { erro: "Não foi possível alterar a escala agora. Altere a lista direto na planilha e avise a chefia." };
    if (r.ok) planilhaMudou();
    return r;
  }
  const l = escalaDemo(), i = l.indexOf(nome);
  if (op === "incluirEscala") { if (i >= 0) return { erro: `${nome} já está na lista da planilha.` }; l.push(nome); return { ok: true }; }
  if (i < 0) return { erro: `${nome} não está na lista da planilha.` };
  const abertos = demo().filter((e) => e.servidor === nome && emAberto(e)).length;
  if (abertos) return { erro: `${nome} ainda tem ${abertos} expediente(s) em aberto. Passe-os a outra pessoa antes de retirar.` };
  l.splice(i, 1);
  return { ok: true };
}

export type PessoaEscala = { nome: string; naPlanilha: string; cargo: string; setor: string; dentro: boolean; abertos: number };

/** A equipe da unidade e quem dela está na lista "Servidor designado". Juízes e visitantes ficam fora da tela. */
export async function equipeNaEscala(): Promise<{ pessoas: PessoaEscala[]; lida: boolean }> {
  const [{ getFichas }, listas, exp] = await Promise.all([import("./pessoas"), getListasPlantao(), getExpedientesPlantao().catch(() => [] as Expediente[])]);
  const servidores = listas?.servidor || [];
  const fichas = (await getFichas().catch(() => [])).filter((f) => f.nome && !/^ju[ií]z/i.test(`${f.setor} ${f.cargo}`) && !/visitante/i.test(f.perfil));
  const pessoas = fichas.map((f) => {
    const naPlanilha = servidores.find((n) => mesmaPessoa(n, f.nome)) || "";
    return { nome: f.nome, naPlanilha, cargo: f.cargo, setor: f.setor, dentro: Boolean(naPlanilha), abertos: naPlanilha ? exp.filter((e) => e.servidor === naPlanilha && emAberto(e)).length : 0 };
  });
  return { pessoas, lida: Boolean(listas) };
}

/** Uma movimentação feita pelo Portal (aba "Histórico" da planilha do plantão). `quando` = "dd/mm/aaaa hh:mm". */
export type Movimento = { quando: string; processo: string; movimento: string; de: string; para: string; por: string };
const agoraBR = () => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date()).replace(", ", " ");
const historicoDemo = () => ((globalThis as unknown as { __plantaoHist?: Movimento[] }).__plantaoHist ||= [
  { quando: "28/12/2026 16:40", processo: "5000107-77.2026.8.13.0000", movimento: "Situação", de: "Em andamento", para: "Finalizado", por: "Carla Souza Nunes" },
  { quando: "28/12/2026 18:05", processo: "5000102-22.2026.8.13.0000", movimento: "Situação", de: "Pendente", para: "Em andamento", por: "Paulo Reis Lima" },
]);

/** Movimentações registradas. `null` = a planilha ainda não tem a aba "Histórico" (ou não deu para ler). */
export async function getHistoricoPlantao(): Promise<Movimento[] | null> {
  if (demoMode || !googleConfigured) return historicoDemo();
  try {
    const l = await readSheet(PLANTAO_SHEET_ID, "'Histórico'!A2:G5000", 0);
    return l.filter((c) => c[0] && c[1]).map((c) => ({ quando: (c[0] || "").trim(), processo: (c[1] || "").trim(), movimento: (c[2] || "").trim(), de: (c[3] || "").trim(), para: (c[4] || "").trim(), por: (c[5] || "").trim() }));
  } catch { return null; }
}
