import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { readSheet, soSeNaoExiste } from "./google";
import { chamar } from "./despachos";
import { addDays, ymd } from "./datas";
import { juntarAssinatura, separarAssinatura, type DadosAssinatura } from "./assinatura-prov";

/**
 * Providências que o juiz pede a um colaborador (de um despacho, de uma audiência...).
 * Ficam na aba "Providências" da planilha do mural; quem grava é o Apps Script,
 * que também avisa o colaborador por e-mail.
 */

export const ORIGENS = ["Despacho com advogado", "Audiência", "Análise de processo", "Outro"] as const;

export const SITUACOES_PROV = {
  pendente: "Pendente",
  andamento: "Em andamento",
  aguardando: "Aguardando terceiro",
  cumprida: "Cumprida – aguardando conferência",
  ajuste: "Reaberta para ajuste",
  finalizada: "Finalizada",
  cancelada: "Cancelada",
} as const;
export type SituacaoProv = keyof typeof SITUACOES_PROV;

export type Providencia = {
  id: string;
  em: string; // dd/mm/aaaa hh:mm
  por: string;
  para: string; // servidor destinatário ("" quando o destino é um setor)
  processo: string;
  origem: string;
  descricao: string;
  prazo: string; // aaaa-mm-dd ou ""
  urgente: boolean;
  limite: string; // máxima urgência: "aaaa-mm-ddThh:mm" (lib/maxima) ou ""
  situacao: SituacaoProv;
  resposta: string;
  alteradoPor: string;
  alteradoEm: string;
  setorDestino: string; // "Setor" ou "Setor/Subsetor" ("" quando o destino é um servidor)
  responsavel: string; // quem assumiu a providência do setor
  comando: string; // do catálogo (aba Comandos); "" nas antigas e no "Outro"
  eventoId: string; // id do evento (aba Eventos) a que a providência pertence, ou ""
  sistema: string; // em qual justiça/sistema o processo está (eproc, PJe, SEEU…), como no pedido de assinatura
  apoios: string[]; // servidores de apoio: veem tudo e comentam; a conclusão é de quem está em "para"
  assinatura: DadosAssinatura | null; // termina em assinatura do juiz: o que já se sabe do pedido (lib/assinatura-prov)
  historico: Movimento[];
};

export type MovimentoExtra = "editada" | "assumida" | "comentário" | "devolvida" | "atribuída" | "apoio";
export type Movimento = { em: string; por: string; situacao: SituacaoProv | MovimentoExtra; nota: string };
const MOV_EXTRA = ["editada", "assumida", "comentário", "devolvida", "atribuída", "apoio"];

// No globalThis: em demonstração, a rota /api/maxima e as ações precisam ver a mesma lista.
const g = globalThis as { provsDemo?: Providencia[] };
const memoria: Providencia[] = (g.provsDemo ??= []);
let semeado = memoria.length > 0;
function exemplo() {
  if (!semeado) {
    semeado = true;
    const h = ymd();
    const base = { por: "Juiz(a) da unidade", resposta: "", alteradoPor: "", alteradoEm: "", limite: "", setorDestino: "", responsavel: "", comando: "", eventoId: "", sistema: "", apoios: [] as string[], assinatura: null as DadosAssinatura | null, historico: [] as Movimento[] };
    memoria.push(
      { ...base, id: "p1", em: "05/12/2026 14:20", para: "Chefe de Secretaria (exemplo)", apoios: ["Servidor B (exemplo)", "Servidora C (exemplo)"], processo: "5000123-45.2026.8.13.0000", origem: "Despacho com advogado", comando: "Certificar", descricao: "Certificar se houve resposta do ofício ao INSS e, se não houve, reiterar com prazo de 10 dias.", prazo: addDays(h, 2), urgente: true, situacao: "pendente" },
      { ...base, id: "p9", em: "08/12/2026 08:30", por: "Chefe de Secretaria (exemplo)", para: "", setorDestino: "Secretaria/Criminal", processo: "0001234-56.2026.8.13.0000", origem: "Audiência", comando: "Requisitar réu preso", eventoId: "ev1", sistema: "PJe", descricao: "Requisitar ao presídio a apresentação do réu para o júri, às 8h, com escolta reforçada.", prazo: addDays(h, 1), urgente: true, situacao: "pendente",
        historico: [{ em: "08/12/2026 08:30", por: "Chefe de Secretaria (exemplo)", situacao: "pendente", nota: "Pedido criado para o setor Secretaria/Criminal" }] },
      { ...base, id: "p10", em: "08/12/2026 08:40", por: "Chefe de Secretaria (exemplo)", para: "Servidor B (exemplo)", processo: "0001234-56.2026.8.13.0000", origem: "Audiência", comando: "Intimar", eventoId: "ev1", sistema: "PJe", descricao: "Intimar as 8 testemunhas arroladas (2 por precatória).", prazo: addDays(h, 0), urgente: false, situacao: "andamento", alteradoPor: "Servidor B (exemplo)", alteradoEm: "08/12/2026 10:02",
        historico: [{ em: "08/12/2026 08:40", por: "Chefe de Secretaria (exemplo)", situacao: "pendente", nota: "Pedido criado" }, { em: "08/12/2026 10:02", por: "Servidor B (exemplo)", situacao: "andamento", nota: "" }] },
      { ...base, id: "p11", em: "08/12/2026 09:05", por: "Servidor C (exemplo)", para: "", setorDestino: "Apoio", processo: "", origem: "Outro", comando: "Agendar / reservar", eventoId: "ev1", descricao: "Reservar o salão do júri, som e projetor para o dia inteiro.", prazo: addDays(h, 3), urgente: false, situacao: "aguardando", alteradoPor: "Servidor C (exemplo)", alteradoEm: "09/12/2026 08:10", responsavel: "Servidor C (exemplo)",
        historico: [{ em: "08/12/2026 09:05", por: "Servidor C (exemplo)", situacao: "pendente", nota: "Pedido criado para o setor Apoio" }, { em: "09/12/2026 08:10", por: "Servidor C (exemplo)", situacao: "aguardando", nota: "Aguardando a empresa do som confirmar." }] },
      { ...base, id: "p2", em: "05/12/2026 16:05", para: "Servidora A (exemplo)", processo: "0002211-11.2026.8.13.0000", origem: "Audiência", descricao: "Expedir carta precatória para oitiva da testemunha que mora em Belo Horizonte.", prazo: "", urgente: false, situacao: "andamento", alteradoPor: "Servidora A (exemplo)", alteradoEm: "06/12/2026 09:10",
        historico: [{ em: "06/12/2026 09:10", por: "Servidora A (exemplo)", situacao: "andamento", nota: "" }] },
      { ...base, id: "p4", em: "06/12/2026 10:15", por: "Assessor(a) (exemplo)", para: "", setorDestino: "Secretaria/Criminal", processo: "0001234-56.2026.8.13.0000", origem: "Análise de processo", descricao: "Expedir alvará de soltura assinado nesta data e dar baixa no BNMP.", prazo: addDays(h, 0), urgente: true, situacao: "pendente",
        historico: [{ em: "06/12/2026 10:15", por: "Assessor(a) (exemplo)", situacao: "pendente", nota: "Pedido criado para o setor Secretaria/Criminal" }] },
      { ...base, id: "p5", em: "06/12/2026 11:40", por: "Servidora A (exemplo)", para: "Servidor B (exemplo)", processo: "5000777-88.2026.8.13.0000", origem: "Análise de processo", descricao: "Atualizar o cálculo do débito com os honorários fixados na sentença.", prazo: addDays(h, 3), urgente: false, situacao: "pendente",
        historico: [{ em: "06/12/2026 11:40", por: "Servidora A (exemplo)", situacao: "pendente", nota: "Pedido criado" }] },
      { ...base, id: "p7", em: "07/12/2026 08:50", por: "Servidora A (exemplo)", para: "", setorDestino: "Juiz", processo: "0003322-70.2026.8.13.0000", origem: "Análise de processo", descricao: "Apreciar o pedido de dilação de prazo da defesa (réu solto).", prazo: addDays(h, 1), urgente: false, situacao: "pendente",
        historico: [{ em: "07/12/2026 08:50", por: "Servidora A (exemplo)", situacao: "pendente", nota: "Pedido criado para o setor Juiz" }] },
      { ...base, id: "p8", em: "09/12/2026 17:20", por: "Chefe de Secretaria (exemplo)", para: "Juiz(a) da unidade", processo: "5000321-09.2026.8.13.0000", origem: "Análise de processo", descricao: "Assinar o ofício 123/2026 à concessionária antes do malote de sexta.", prazo: addDays(h, 1), urgente: true, situacao: "pendente",
        historico: [{ em: "09/12/2026 17:20", por: "Chefe de Secretaria (exemplo)", situacao: "pendente", nota: "Pedido criado" }] },
      { ...base, id: "p12", em: "10/12/2026 09:30", para: "Servidora A (exemplo)", processo: "5000654-32.2026.8.13.0000", sistema: "PJe", origem: "Análise de processo", comando: "Elaborar minuta", descricao: "Minutar decisão sobre o pedido de tutela de urgência (fornecimento de medicamento).", prazo: addDays(h, 1), urgente: true, situacao: "pendente", assinatura: { ato: "Decisão", urgencia: "🔴 Liminar / tutela de urgência", destino: "juiz" },
        historico: [{ em: "10/12/2026 09:30", por: "Juiz(a) da unidade", situacao: "pendente", nota: "Pedido criado" }] },
      { ...base, id: "p13", em: "10/12/2026 09:45", para: "Servidora A (exemplo)", processo: "5000871-10.2026.8.13.0000", origem: "Análise de processo", comando: "Elaborar minuta", descricao: "Minutar decisão saneadora.", prazo: "", urgente: false, situacao: "cumprida", resposta: "Minuta pronta na tarefa.", alteradoPor: "Servidora A (exemplo)", alteradoEm: "11/12/2026 10:00",
        historico: [{ em: "11/12/2026 10:00", por: "Servidora A (exemplo)", situacao: "cumprida", nota: "Minuta pronta na tarefa." }] },
      { ...base, id: "p14", em: "02/12/2026 16:00", para: "Servidora A (exemplo)", processo: "0002222-12.2026.8.13.0000", sistema: "eproc", origem: "Análise de processo", comando: "Elaborar minuta", descricao: "Minutar decisão sobre a liminar.", prazo: "", urgente: false, situacao: "cumprida", assinatura: { ato: "Decisão liminar", urgencia: "🔴 Liminar / tutela de urgência", destino: "juiz" }, alteradoPor: "Servidora A (exemplo)", alteradoEm: "03/12/2026 09:12",
        historico: [{ em: "03/12/2026 09:12", por: "Servidora A (exemplo)", situacao: "cumprida", nota: "Encaminhada para assinatura: Decisão liminar · Liminar / tutela de urgência · processo 0002222-12.2026.8.13.0000" }] },
      { ...base, id: "p6", em: "08/12/2026 09:12", para: "Chefe de Secretaria (exemplo)", processo: "5000456-78.2026.8.13.0000", origem: "Análise de processo", descricao: "Fazer conclusão para decisão.", prazo: "", urgente: false,
        situacao: "finalizada", resposta: "Conclusão feita.", alteradoPor: "Juiz(a) da unidade", alteradoEm: "09/12/2026 11:55",
        historico: [
          { em: "09/12/2026 07:09", por: "Chefe de Secretaria (exemplo)", situacao: "cumprida", nota: "Conclusão." },
          { em: "09/12/2026 11:55", por: "Juiz(a) da unidade", situacao: "finalizada", nota: "" },
        ] },
      { ...base, id: "p3", em: "04/12/2026 15:40", para: "Chefe de Secretaria (exemplo)", processo: "5000999-10.2026.8.13.0000", origem: "Audiência", descricao: "Intimar a parte autora para juntar o laudo médico atualizado.", prazo: "", urgente: false,
        situacao: "cumprida", resposta: "Intimação expedida pelo DJe em 05/12.", alteradoPor: "Chefe de Secretaria (exemplo)", alteradoEm: "05/12/2026 11:02",
        historico: [
          { em: "05/12/2026 08:30", por: "Chefe de Secretaria (exemplo)", situacao: "cumprida", nota: "Intimação expedida." },
          { em: "05/12/2026 09:15", por: "Juiz(a) da unidade", situacao: "ajuste", nota: "Faltou fixar o prazo de 15 dias na intimação." },
          { em: "05/12/2026 11:02", por: "Chefe de Secretaria (exemplo)", situacao: "cumprida", nota: "Intimação expedida pelo DJe em 05/12." },
        ] },
    );
  }
  return memoria;
}

export async function getProvidencias(): Promise<Providencia[]> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) return [...exemplo()];
  let rows: string[][] = [];
  let hist: string[][] = [];
  try {
    [rows, hist] = await Promise.all([
      readSheet(config.sheetMuralId, "'Providências'!A2:T3000", 0),
      readSheet(config.sheetMuralId, "'Providências – histórico'!A2:E20000", 0).catch(() => []),
    ]);
  } catch (e) {
    return soSeNaoExiste(e); // aba ainda não criada
  }
  const porId = new Map<string, Movimento[]>();
  for (const h of hist) {
    if (!h[0]) continue;
    const l = porId.get(h[0].trim()) || [];
    l.push({ em: (h[1] || "").slice(0, 16), por: h[2] || "", situacao: (MOV_EXTRA.includes((h[3] || "").trim()) || (h[3] || "").trim() in SITUACOES_PROV ? h[3].trim() : "pendente") as Movimento["situacao"], nota: h[4] || "" });
    porId.set(h[0].trim(), l);
  }
  return rows
    .filter((r) => r[0] && (r[3] || r[13]))
    .map((r) => ({
      id: r[0].trim(),
      em: (r[1] || "").slice(0, 16),
      por: r[2] || "",
      para: (r[3] || "").trim(),
      processo: r[4] || "",
      origem: r[5] || "",
      ...separarAssinatura(r[6] || ""),
      prazo: (r[7] || "").trim().slice(0, 10),
      urgente: /^sim$/i.test((r[8] || "").trim()),
      situacao: ((r[9] || "").trim() in SITUACOES_PROV ? r[9].trim() : "pendente") as SituacaoProv,
      resposta: r[10] || "",
      alteradoPor: r[11] || "",
      alteradoEm: (r[12] || "").slice(0, 16),
      setorDestino: (r[13] || "").trim(),
      responsavel: (r[14] || "").trim(),
      comando: (r[15] || "").trim(),
      eventoId: (r[16] || "").trim(),
      sistema: (r[17] || "").trim(),
      limite: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test((r[19] || "").trim()) ? r[19].trim() : "",
      apoios: (r[18] || "").split(";").map((x) => x.trim()).filter(Boolean),
      historico: porId.get(r[0].trim()) || [],
    }));
}

/** Com o colaborador (falta fazer). */
export const comServidor = (p: Pick<Providencia, "situacao">) => p.situacao === "pendente" || p.situacao === "andamento" || p.situacao === "aguardando" || p.situacao === "ajuste";
/** Ainda não encerrada pelo juiz (inclui as cumpridas aguardando conferência). */
export const aberta = (p: Pick<Providencia, "situacao">) => comServidor(p) || p.situacao === "cumprida";

/**
 * Está com o juiz: pedida a ele, assumida por ele ou feita ao setor "Juiz" e ainda sem responsável (15/12/2026).
 * `meu` vem de `ehMeuNome` (lib/papel).
 */
export const comOJuiz = (p: Pick<Providencia, "situacao" | "para" | "responsavel" | "setorDestino">, meu: (n: string) => boolean) =>
  comServidor(p) && (meu(p.para) || meu(p.responsavel) || (/^ju[ií]z$/i.test(p.setorDestino) && !p.responsavel));

/** Abertas primeiro: urgentes, depois por prazo, depois pela data do pedido. */
export function ordenarProv(l: Providencia[]) {
  const data = (s: string) => s.replace(/^(\d{2})\/(\d{2})\/(\d{4})(.*)$/, "$3-$2-$1$4");
  return [...l].sort((a, b) =>
    (a.limite || "9999").localeCompare(b.limite || "9999") ||
    Number(b.urgente) - Number(a.urgente) ||
    (a.prazo || "9999").localeCompare(b.prazo || "9999") ||
    data(a.em).localeCompare(data(b.em)),
  );
}

export async function gravarProvidencia(
  op: "criar" | "situacao" | "editar" | "assumir" | "comentar" | "devolver" | "atribuir" | "apoio" | "naoposso",
  d: Partial<Omit<Providencia, "em" | "alteradoPor" | "alteradoEm" | "historico">> & { por: string; nota?: string; anterior?: string; setor?: string; alvo?: string },
): Promise<{ ok?: boolean; erro?: string; avisado?: number }> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) {
    const lista = exemplo();
    const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).replace(",", "").slice(0, 16);
    if (op === "criar") {
      lista.push({
        id: Math.random().toString(36).slice(2, 10), em: agora, por: d.por, para: d.para || "", processo: d.processo || "",
        origem: d.origem || "", descricao: d.descricao || "", prazo: d.prazo || "", urgente: Boolean(d.urgente), limite: d.limite || "",
        situacao: "pendente", resposta: "", alteradoPor: "", alteradoEm: "", setorDestino: d.setor || "", responsavel: "",
        comando: d.comando || "", eventoId: d.eventoId || "", sistema: d.sistema || "", apoios: d.apoios || [], assinatura: d.assinatura || null,
        historico: [{ em: agora, por: d.por, situacao: "pendente", nota: d.setor ? `Pedido criado para o setor ${d.setor}` : "Pedido criado" }],
      });
      return { ok: true, avisado: 1 };
    }
    const p = lista.find((x) => x.id === d.id);
    if (!p) return { erro: "Providência não encontrada." };
    if (op === "assumir") {
      if (p.responsavel && p.responsavel !== d.por) return { erro: `Já assumida por ${p.responsavel}.` };
      p.responsavel = d.por;
      p.situacao = "andamento";
      p.historico.push({ em: agora, por: d.por, situacao: "assumida", nota: d.nota || "" });
      p.alteradoPor = d.por;
      p.alteradoEm = agora;
      return { ok: true };
    }
    if (op === "atribuir") {
      p.responsavel = d.alvo || "";
      p.historico.push({ em: agora, por: d.por, situacao: "atribuída", nota: d.alvo || "" });
      p.alteradoPor = d.por;
      p.alteradoEm = agora;
      return { ok: true };
    }
    if (op === "apoio") {
      if (d.alvo && !p.apoios.includes(d.alvo)) p.apoios.push(d.alvo);
      p.historico.push({ em: agora, por: d.por, situacao: "apoio", nota: d.alvo || "" });
      p.alteradoPor = d.por;
      p.alteradoEm = agora;
      return { ok: true };
    }
    if (op === "comentar" || op === "naoposso") {
      const txt = op === "naoposso" ? `Não consigo agora: ${d.nota || ""}` : d.nota || "";
      p.resposta = txt;
      p.historico.push({ em: agora, por: d.por, situacao: "comentário", nota: txt });
      p.alteradoPor = d.por;
      p.alteradoEm = agora;
      return { ok: true };
    }
    if (op === "devolver") {
      if (!p.setorDestino) return { erro: "Esta providência não é de setor; para trocar o destinatário, edite o pedido." };
      p.responsavel = "";
      p.situacao = "pendente";
      p.historico.push({ em: agora, por: d.por, situacao: "devolvida", nota: d.nota || "" });
      p.alteradoPor = d.por;
      p.alteradoEm = agora;
      return { ok: true };
    }
    if (op === "editar") {
      if (p.setorDestino && p.responsavel) return { erro: `${p.responsavel} já assumiu. Use “Responder” para complementar.` };
      Object.assign(p, { para: d.para, sistema: d.sistema || "", processo: d.processo || "", origem: d.origem || "", descricao: d.descricao || "", prazo: d.prazo || "", urgente: Boolean(d.urgente), limite: d.limite || "", apoios: d.apoios || [], assinatura: d.assinatura || null });
      p.historico.push({ em: agora, por: d.por, situacao: "editada", nota: d.nota || "" });
      p.alteradoPor = d.por;
      p.alteradoEm = agora;
      return { ok: true, avisado: 1 };
    }
    if (d.situacao) p.situacao = d.situacao;
    if (d.nota) p.resposta = d.nota;
    p.historico.push({ em: agora, por: d.por, situacao: p.situacao, nota: d.nota || "" });
    p.alteradoPor = d.por;
    p.alteradoEm = agora;
    return { ok: true };
  }
  const { assinatura, ...resto } = d;
  const r = await chamar<{ ok?: boolean; erro?: string; avisado?: number }>({ acao: "providencia", op, ...resto, ...(d.descricao ? { descricao: juntarAssinatura(d.descricao, assinatura) } : {}), evento: d.eventoId || "", apoios: (d.apoios || []).join("; ") });
  return r || { erro: "Não foi possível salvar agora. Tente de novo em alguns minutos." };
}

