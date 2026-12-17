import "server-only";
import { authConfigured, config, demoMode, googleConfigured } from "./config";
import { abaNaoExiste, readSheet } from "./google";
import { chamar } from "./despachos";
import type { User } from "./user";
import { getUnidade } from "./unidade";
import { PASSOS, type Agente, type Comunicacao, type OpRede, type SitRede } from "./rede-tipos";

const semPlanilha = () => demoMode || !googleConfigured || !config.sheetMuralId;

/** Desligado de fábrica: campo "Comunicações da Rede (infância)" da aba Unidade = sim. Na demonstração, sempre ligado. */
export const redeLigada = async () => demoMode || (await getUnidade()).redeInfancia;

const vazio = (e: unknown) => { if (abaNaoExiste(e)) return [] as string[][]; throw e; };

/**
 * Agentes da Rede (aba "Rede – agentes"). Lista PRÓPRIA, separada da aba Acessos: quem está aqui entra só em /rede e não abre
 * nenhuma página da equipe. Falha de leitura sobe: sem conferir o cadastro, ninguém entra.
 */
export async function getAgentes(): Promise<Agente[]> {
  if (semPlanilha()) return demo().agentes;
  return (await readSheet(config.sheetMuralId!, "'Rede – agentes'!A2:F500", 0).catch(vazio))
    .filter((r) => (r[0] || "").includes("@") && (r[3] || "").trim() === "ativo")
    .map((r) => ({ email: r[0].trim().toLowerCase(), nome: (r[1] || "").trim(), orgao: (r[2] || "").trim() }));
}

/** Aba "Rede" (colunas em Despachos.gs, REDE_COLS) e o histórico; a mais nova primeiro. */
export async function getRede(): Promise<Comunicacao[]> {
  if (semPlanilha()) return demo().lista;
  const [rows, hist] = await Promise.all([
    readSheet(config.sheetMuralId!, "Rede!A2:M5000", 0).catch(vazio),
    readSheet(config.sheetMuralId!, "'Rede – histórico'!A2:D15000", 0).catch(vazio),
  ]);
  const porId = new Map<string, Comunicacao["historico"]>();
  for (const h of hist) if (h[0]) porId.set(h[0], [...(porId.get(h[0]) || []), { em: h[1] || "", por: h[2] || "", mov: h[3] || "" }]);
  return rows.filter((r) => r[0]).map((r) => {
    const c = (i: number) => (r[i] || "").trim();
    return {
      id: c(0), em: c(1), por: c(2), email: c(3).toLowerCase(), orgao: c(4), tipo: c(5), alerta: c(6) === "sim", processo: c(7), doc: c(8), juntada: c(9),
      sit: (c(10) || "nova") as SitRede, alteradoPor: c(11), alteradoEm: c(12), historico: porId.get(c(0)) || [],
    };
  }).reverse();
}

/** Quem está em /rede: a conta Google e, se cadastrado, o agente. `falhou`: o cadastro não pôde ser lido. */
export async function sessaoRede(): Promise<{ email: string | null; agente: Agente | null; falhou?: boolean; desligada?: boolean }> {
  if (demoMode) {
    const alvo = process.env.DEMO_REDE || "Serviço de acolhimento"; // demonstração: DEMO_REDE=fora mostra quem não é cadastrado
    return { email: "agente@exemplo.com", agente: demo().agentes.find((a) => a.orgao === alvo) || null };
  }
  if (!(await redeLigada())) return { email: null, agente: null, desligada: true };
  if (!authConfigured) return { email: null, agente: null };
  const { auth } = await import("@/auth");
  const email = (await auth())?.user?.email?.trim().toLowerCase() || null;
  if (!email) return { email: null, agente: null };
  try { return { email, agente: (await getAgentes()).find((a) => a.email === email) || null }; }
  catch { return { email, agente: null, falhou: true }; }
}

/**
 * Na equipe: o juiz, quem trabalha na mesa dele, as chefias e os servidores (perfil "Servidor" na ficha ou cargo "Servidor" na
 * aba Acessos, sem vínculo de estágio ou terceirização). Juiz visitante, estagiários e colaboradores não entram: segredo de justiça.
 */
export async function podeVerInfancia(u: User): Promise<boolean> {
  if (!(await redeLigada())) return false;
  const { auxiliaOJuiz, ehVisitante, perfil } = await import("./papel");
  if (await ehVisitante(u)) return false;
  const eu = await perfil(u);
  if (eu.magistrado || eu.chefia || (await auxiliaOJuiz(u))) return true;
  if (semPlanilha()) return !/estagi/i.test(eu.nome);
  const e = u.email.trim().toLowerCase();
  const [{ getFichas }, rows] = await Promise.all([import("./pessoas"), readSheet(config.sheetMuralId!, "Acessos!A2:C500", 120).catch(() => [] as string[][])]);
  const papel = (rows.find((r) => (r[0] || "").trim().toLowerCase() === e)?.[2] || "").trim();
  const f = (await getFichas().catch(() => [])).find((x) => x.email.trim().toLowerCase() === e);
  const fora = /estagi|terceir|colabora/i;
  if (fora.test(papel) || (f && fora.test(`${f.perfil} ${f.vinculo} ${f.cargo}`))) return false;
  const servidor = /^(servidora?|chefe)\b/i;
  return servidor.test(f?.perfil || "") || servidor.test(papel);
}

type Dados = Partial<Pick<Comunicacao, "id" | "email" | "orgao" | "tipo" | "alerta" | "processo" | "doc" | "juntada">> & { por: string };
type Resposta = { ok?: boolean; erro?: string };
const SEM_REDE = { erro: "Não foi possível falar com a planilha agora. Tente de novo em instantes." };

export async function gravarRede(op: OpRede, d: Dados): Promise<Resposta> {
  return semPlanilha() ? simular(op, d) : (await chamar<Resposta>({ acao: "rede", op, ...d })) || SEM_REDE;
}
export async function gravarAgente(op: "incluirAgente" | "retirarAgente", a: Agente, por: string): Promise<Resposta> {
  if (!semPlanilha()) return (await chamar<Resposta>({ acao: "rede", op, ...a, por })) || SEM_REDE;
  const s = demo();
  s.agentes = s.agentes.filter((x) => x.email !== a.email);
  if (op === "incluirAgente") s.agentes.push(a);
  return { ok: true };
}

/* ---------------- demonstração ---------------- */
const g = globalThis as unknown as { __rede?: { lista: Comunicacao[]; agentes: Agente[] } };
const txt = (menosMin = 0) => new Date(Date.now() - menosMin * 6e4).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "").slice(0, 16);
function demo() {
  if (g.__rede) return g.__rede;
  const A = "Serviço de acolhimento";
  const m = (n: string, orgao: string, tipo: string, sit: SitRede, min: number, alerta = false): Comunicacao => ({
    id: `r${n}`, em: txt(min), por: `Agente de exemplo (${orgao})`, email: orgao === A ? "agente@exemplo.com" : "outro@exemplo.com", orgao, tipo, alerta, processo: `5000${n}${n}${n}-00.2026.8.13.0000`,
    doc: `10000000${n}${n}`, juntada: new Date(Date.now() - min * 6e4).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }), sit, alteradoPor: sit === "nova" ? "" : "Chefe de Secretaria (exemplo)", alteradoEm: sit === "nova" ? "" : txt(min - 5),
    historico: [{ em: txt(min), por: `Agente de exemplo (${orgao})`, mov: "comunicar" }, ...(sit === "nova" ? [] : [{ em: txt(min - 5), por: "Chefe de Secretaria (exemplo)", mov: sit === "devolvida" ? "devolver" : sit === "encerrada" ? "encerrar" : sit }])],
  });
  return (g.__rede = {
    agentes: [{ email: "agente@exemplo.com", nome: "Agente de exemplo", orgao: A }, { email: "conselho@exemplo.com", nome: "Conselheiro de exemplo", orgao: "Conselho Tutelar" }],
    lista: [
      m("2", A, "Evasão ou retorno", "nova", 12, true), m("6", "CREAS", "Relatório da medida socioeducativa", "nova", 200), m("7", "Conselho Tutelar", "Resposta a ofício do Juízo", "nova", 1300),
      m("1", A, "Relatório trimestral de reavaliação", "gabinete", 1500), m("3", A, "Plano individual de atendimento (PIA)", "devolvida", 2900), m("8", "Saúde", "Relatório de atendimento", "secretaria", 4300),
      m("4", A, "Resposta a ofício do Juízo", "ciencia", 11000), m("5", A, "Relatório para reintegração familiar", "encerrada", 14000),
    ],
  });
}
const REPETIDA = "Este documento já foi comunicado neste processo.";
function simular(op: OpRede, d: Dados): Resposta {
  const { lista } = demo(), repetida = lista.some((x) => x.id !== d.id && x.processo === d.processo && x.doc === d.doc);
  if (op === "comunicar") {
    if (repetida) return { erro: REPETIDA };
    lista.unshift({ id: Math.random().toString(36).slice(2, 10), em: txt(), por: d.por, email: d.email || "", orgao: d.orgao || "", tipo: d.tipo || "", alerta: Boolean(d.alerta), processo: d.processo || "", doc: d.doc || "", juntada: d.juntada || "", sit: "nova", alteradoPor: "", alteradoEm: "", historico: [{ em: txt(), por: d.por, mov: op }] });
    return { ok: true };
  }
  const c = lista.find((x) => x.id === d.id), p = PASSOS[op];
  if (!c) return { erro: "Comunicação não encontrada." };
  if (!p[0].includes(c.sit)) return { erro: "Esta comunicação já mudou de situação. Recarregue a página." };
  if (op === "corrigir") { if (repetida) return { erro: REPETIDA }; Object.assign(c, { tipo: d.tipo, alerta: d.alerta, processo: d.processo, doc: d.doc, juntada: d.juntada }); }
  c.sit = p[1]; c.alteradoPor = d.por; c.alteradoEm = txt(); c.historico = [...c.historico, { em: txt(), por: d.por, mov: op }];
  return { ok: true };
}
