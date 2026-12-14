/** Constantes, tipos e regras do preparo das audiências (usados também no navegador). */

/** Quantos dias à frente as audiências entram no preparo (a régua começa em D−45). */
export const DIAS_ANTES = 60;
/** A esta distância da data, a audiência que não está pronta fica em risco. */
export const DIAS_ALERTA = 7;

/* ---------------- perfil da audiência ---------------- */
export const PERFIL = [
  ["pericia", "Perícia"],
  ["fora", "Testemunha fora da comarca"],
  ["estado", "Em outro estado"],
  ["dp", "Defensoria"],
  ["mp", "Ministério Público"],
  ["preso", "Réu preso"],
  ["req", "Servidor ou militar"],
  ["aut", "Autoridade (art. 454)"],
  ["interprete", "Intérprete ou curador"],
] as const;
export type ChavePerfil = (typeof PERFIL)[number][0];
export const NOME_PERFIL: Record<string, string> = Object.fromEntries(PERFIL);

/* ---------------- checklist por fases ---------------- */
/** Setor de cada tarefa: "Secretaria" (a Cível ou a Criminal, conforme a audiência), salvo as do Gabinete. */
export type SetorTarefa = "Secretaria" | "Gabinete";
export type ItemCheck = { id: string; txt: string; ref: string; d: number; se?: ChavePerfil; fase: string; setor: SetorTarefa };
type Linha = [id: string, txt: string, ref?: string, d?: number, se?: ChavePerfil];
export type Fase = { id: string; nome: string; abre: number; prazo: number; itens: ItemCheck[] };

const GABINETE = new Set(["mod", "midias"]);
const fase = (id: string, nome: string, abre: number, prazo: number, linhas: Linha[]): Fase => ({
  id,
  nome,
  abre,
  prazo,
  itens: linhas.map(([i, txt, ref = "", d, se]) => ({ id: i, txt, ref, d: d ?? prazo, se, fase: id, setor: GABINETE.has(i) ? "Gabinete" : "Secretaria" })),
});

export const FASES: Fase[] = [
  fase("rec", "Ao receber", 45, 45, [
    ["perfil", "Perfil da audiência definido"],
    ["mod", "Modalidade definida (presencial, híbrida ou virtual)"],
    ["ajustes", "Prazo de ajustes ao saneamento conferido", "art. 357, § 1º"],
    ["rolprazo", "Prazo do rol aberto e vencimento anotado", "art. 357, § 4º"],
    ["rol", "Rol apresentado ou situação conferida"],
    ["resp", "Quem intima cada testemunha identificado", "art. 455"],
    ["ambas", "Testemunha arrolada pelas duas partes conferida"],
    ["dep", "Depoimentos pessoais identificados", "art. 385"],
    ["desp", "Custas e despesas recolhidas ou gratuidade conferida"],
  ]),
  fase("exp", "Expedição", 45, 35, [
    ["link", "Link institucional inserido nas intimações"],
    ["adv", "Advogados intimados"],
    ["pes", "Partes intimadas pessoalmente para depoimento, com advertência", "art. 385, § 1º"],
    ["jud", "Testemunhas de intimação judicial intimadas", "art. 455, § 4º"],
    ["mp", "Ministério Público intimado", "", undefined, "mp"],
    ["dp", "Defensoria intimada", "art. 186", undefined, "dp"],
    ["dppes", "Parte assistida intimada pessoalmente, se pedido", "art. 186, § 2º", undefined, "dp"],
    ["preso", "Réu preso: requisição, escolta ou vídeo com a unidade", "", undefined, "preso"],
    ["req", "Requisição de servidor ou militar enviada", "art. 455, § 4º, III", undefined, "req"],
    ["aut", "Autoridade: dia, hora e local pedidos", "art. 454", undefined, "aut"],
    ["interp", "Intérprete ou curador providenciado", "", undefined, "interprete"],
    ["sala", "Sala passiva reservada e certificada nos autos (data, hora, endereço)", "", undefined, "fora"],
    ["estado", "Viabilidade conferida no outro estado", "", undefined, "estado"],
    ["prec", "Carta precatória expedida, se necessária", "", undefined, "fora"],
    ["precint", "Partes intimadas da expedição da precatória", "art. 261, § 1º", undefined, "fora"],
  ]),
  fase("conf", "Conferência", 20, 10, [
    ["laudo", "Laudo pericial entregue", "art. 477", 20, "pericia"],
    ["manif", "Prazo de manifestação sobre o laudo aberto", "art. 477, § 1º", 15, "pericia"],
    ["conf", "Conferência preventiva feita", "", 15],
    ["esp", "Compromisso de apresentação espontânea registrado", "art. 455, § 2º", 15],
    ["frust", "Frustração da intimação pelo advogado comprovada", "art. 455, § 4º, I", 15],
    ["pedjud", "Pedido de intimação judicial levado ao juiz", "art. 455, § 4º, II", 15],
    ["prec2", "Precatória acompanhada e conferida", "", 10, "fora"],
    ["perito", "Perito intimado para esclarecimentos", "art. 477, § 4º", 10, "pericia"],
  ]),
  fase("d5", "Mandados e comprovantes", 5, 3, [
    ["mand", "Mandados devolvidos e conferidos", "", 5],
    ["tardio", "Mandado devolvido em cima da hora registrado e levado ao juiz", "Prov. 355, art. 266, II", 5],
    ["comp", "Comprovantes do advogado juntados e conferidos", "art. 455, § 1º", 3],
    ["h48", "Antecedência mínima de 48 horas conferida", "art. 218, § 2º", 3],
  ]),
  fase("vesp", "Véspera", 1, 1, [
    ["links", "Links da audiência encaminhados"],
    ["imp", "Impedimentos submetidos ao juiz"],
  ]),
  fase("dep", "Depois da audiência", 0, 0, [
    ["midias", "Gravação enviada ao PJe Mídias e link nos autos"],
    ["cancel", "Reservas de sala canceladas, se houve redesignação"],
  ]),
];
export const ITENS_CK: Record<string, ItemCheck> = Object.fromEntries(FASES.flatMap((f) => f.itens.map((i) => [i.id, i])));
/** Itens que contam para "pronta" (tudo menos o que é feito depois da audiência). */
export const ANTES = FASES.filter((f) => f.id !== "dep").flatMap((f) => f.itens.map((i) => i.id));

export type Marco = { d: number; nome: string; q?: string; fase?: string; itens?: string[]; pronta?: boolean; alerta: string };
export const MARCOS: Marco[] = [
  { d: 45, nome: "Triagem", fase: "rec", alerta: "Triagem: perfil, prazos e rol" },
  { d: 35, nome: "Expedição", fase: "exp", alerta: "Expedição: intimações, salas e precatórias" },
  { d: 20, nome: "Laudo", itens: ["laudo"], alerta: "Conferir a entrega do laudo pericial" },
  { d: 15, nome: "Conferência", q: "preventiva", itens: ["conf"], alerta: "Conferência preventiva — checklist completa" },
  { d: 10, nome: "Perito", itens: ["perito"], alerta: "Intimar o perito para esclarecimentos" },
  { d: 5, nome: "Mandados", itens: ["mand"], alerta: "Conferir a devolução dos mandados" },
  { d: 3, nome: "Comprovantes", itens: ["comp"], alerta: "Conferir os comprovantes do advogado (art. 455)" },
  { d: 0, nome: "Audiência", q: "conferência final", pronta: true, alerta: "Conferência final" },
];

/* ---------------- dados gravados ---------------- */
export type MarcaItem = { s: "ok" | "na"; por: string; em: string };
export type Registro = { em: string; por: string; acao: string };
/** Gravado como JSON na coluna "Itens" da aba "Preparo audiências". */
export type Checklist = { v: 2; perfil: string[]; m: Record<string, MarcaItem>; log: Registro[] };
export const checklistVazio = (crime = false): Checklist => ({ v: 2, perfil: crime ? ["mp"] : [], m: {}, log: [] });

export const PAPEIS = ["Parte autora", "Parte ré", "Réu", "Vítima", "Advogado(a)", "Testemunha", "Informante", "Perito", "Intérprete", "Outro"] as const;
export const FORMAS = ["Presencial", "Virtual", "Sala passiva", "Preso (vídeo/escolta)"] as const;
export const INTIMACAO = {
  pendente: "A intimar",
  expedida: "Expedida",
  intimado: "Intimado(a)",
  "nao-localizado": "Não localizado(a)",
  parte: "A cargo da parte",
  dispensado: "Dispensado(a)",
} as const;
export type Intimacao = keyof typeof INTIMACAO;
export type Participante = { papel: string; nome: string; forma: string; intimacao: Intimacao; obs: string };

export const SITUACOES = {
  pendente: "Sem conferência",
  conferencia: "Em conferência",
  pronta: "Pronta",
  risco: "Risco de redesignação",
} as const;
export type Situacao = keyof typeof SITUACOES;

export type Preparo = {
  id: string;
  responsavel: string;
  situacao: Situacao;
  check: Checklist;
  participantes: Participante[];
  obs: string;
  atualizadoEm: string;
  atualizadoPor: string;
  historico: Registro[];
  /** A linha da planilha ainda não tem a checklist nova (formato antigo ou vazia). */
  semCheck?: boolean;
};

/* ---------------- regras (puras) ---------------- */
const utc = (ymd: string) => Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10));
export const somaDias = (ymd: string, n: number) => new Date(utc(ymd) + n * 864e5).toISOString().slice(0, 10);
export const entre = (de: string, ate: string) => Math.round((utc(ate) - utc(de)) / 864e5);
export const ddmm = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
/** Data de um prazo "d dias antes" da audiência. */
export const dataD = (dia: string, d: number) => somaDias(dia, -d);

/** Prazos vencidos antes da estreia da checklist nova não contam como atraso. */
export const INICIO_CHECKLIST = "2026-12-14";
const venceuDeVerdade = (prazo: string, hoje: string) => entre(hoje, prazo) < 0 && prazo >= INICIO_CHECKLIST;

export type EstItem = "" | "ok" | "na" | "naP";
export const naPerfil = (c: Checklist, id: string) => {
  const se = ITENS_CK[id]?.se;
  return Boolean(se && !c.perfil.includes(se));
};
export const estItem = (c: Checklist, id: string): EstItem => (naPerfil(c, id) ? "naP" : c.m[id]?.s || "");
export const contaveis = (c: Checklist) => ANTES.filter((id) => { const e = estItem(c, id); return e !== "na" && e !== "naP"; });
export const feitos = (c: Checklist) => contaveis(c).filter((id) => estItem(c, id) === "ok").length;
export const completa = (c: Checklist) => feitos(c) === contaveis(c).length;

export type EstMarco = "" | "feito" | "na" | "hoje" | "atraso";
export function estadoMarco(c: Checklist, pronta: boolean, dia: string, hoje: string, m: Marco): EstMarco {
  if (m.pronta) {
    if (pronta) return "feito";
    const n = entre(hoje, dia);
    return n === 0 ? "hoje" : n < 0 ? "atraso" : "";
  }
  const ids = m.fase ? FASES.find((f) => f.id === m.fase)!.itens.map((i) => i.id) : m.itens || [];
  const est = ids.map((id) => estItem(c, id));
  if (est.every((e) => e === "na" || e === "naP")) return "na";
  if (est.every((e) => e !== "")) return "feito";
  const prazo = dataD(dia, m.d);
  const n = entre(hoje, prazo);
  return venceuDeVerdade(prazo, hoje) ? "atraso" : n === 0 ? "hoje" : "";
}
export type EstFase = "ok" | "atrasada" | "agora" | "futura";
export function estadoFase(c: Checklist, dia: string, hoje: string, f: Fase): EstFase {
  if (!f.itens.some((i) => estItem(c, i.id) === "")) return "ok";
  if (f.id === "dep") return entre(hoje, dia) < 0 ? "agora" : "futura";
  if (venceuDeVerdade(dataD(dia, f.prazo), hoje)) return "atrasada";
  return entre(hoje, dataD(dia, f.abre)) <= 0 ? "agora" : "futura";
}

/** Prazo de item vencido (e que conta como atraso). */
export const itemVencido = (dia: string, hoje: string, d: number) => venceuDeVerdade(dataD(dia, d), hoje);
