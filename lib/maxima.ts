/**
 * Máxima urgência (16/12/2026): quem pede informa o horário-limite, e a contagem é regressiva até ele.
 * `limite` = "aaaa-mm-ddThh:mm" no horário de Brasília; vazio = não é máxima urgência.
 */
type P = { limite?: string; situacao: string };
const ms = (s: string) => Date.parse(s.replace(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{1,2}):(\d{2}).*$/, (_, d, m, a, h, n) => `${a}-${m}-${d}T${h.padStart(2, "0")}:${n}`) + ":00-03:00");

/** Ainda por fazer e com máxima urgência. */
export const maximaAberta = (p: P) => Boolean(p.limite) && ["pendente", "andamento", "aguardando", "ajuste"].includes(p.situacao);
/** Minutos até o limite (negativo: já passou). */
export const minutosAte = (limite: string, agora: number) => Math.ceil((ms(limite) - agora) / 6e4);
/** Quanto resta do tempo dado, de 0 a 100. */
export const restaPct = (em: string, limite: string, agora: number) => { const t = ms(limite) - ms(em); return t > 0 ? Math.max(0, Math.min(100, ((ms(limite) - agora) / t) * 100)) : 0; };
/**
 * O horário-limite como a planilha devolve. Gravado "2026-12-17T17:37", o Google Planilhas pode guardar como data e mostrar
 * "2026-12-17 17:37" (ou "17/12/2026 17:37:00"): sem aceitar essas formas, a máxima urgência virava um "Urgente" comum, sem janela.
 */
export function lerLimite(s: string) {
  const v = (s || "").trim();
  const a = /^(\d{4})-(\d{2})-(\d{2})[T ]+(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(v);
  const b = a ? null : /^(\d{1,2})\/(\d{1,2})\/(\d{4})[T ]+(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(v);
  if (!a && !b) return "";
  const [ano, mes, dia, h, m] = a ? a.slice(1) : [b![3], b![2], b![1], b![4], b![5]];
  return `${ano}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}T${h.padStart(2, "0")}:${m}`;
}
export const horaDe = (limite: string) => limite.slice(11, 16);

/** 85 → "1h25"; 42 → "42 min". */
export const duracao = (m: number) => { const n = Math.abs(m); return n < 60 ? `${n} min` : `${Math.floor(n / 60)}h${n % 60 ? String(n % 60).padStart(2, "0") : ""}`; };
export const tempoTxt = (m: number) => (m > 0 ? `faltam ${duracao(m)}` : m === 0 ? "o tempo acabou" : `passou há ${duracao(m)}`);

/** "aaaa-mm-dd" e "hh:mm" de agora (mais `mais` minutos), em Brasília. */
export const agoraBR = (mais = 0) => { const s = new Date(Date.now() + mais * 6e4).toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }); return { dia: s.slice(0, 10), hora: s.slice(11, 16) }; };

type Mov = { por: string; situacao: string; nota: string };
type Prov = P & { por: string; para: string; responsavel: string; setorDestino: string; apoios: string[]; historico: Mov[] };
const ZERA = ["ajuste", "devolvida", "atribuída"];
export const NAO_CONSIGO = "Não consigo agora";

/**
 * As de máxima urgência que a pessoa precisa ver: responsável, apoios e, sem responsável, todos do setor. O juiz e quem trabalha na
 * mesa dele (`acompanha`) veem todas. O setor e quem só acompanha podem fechar a janela (`fecha`). `resposta`:
 * "" = ainda não respondeu (janela); "sim" = respondeu (faixa, só para quem faz); "nao" = avisou que não consegue (nada).
 * Um novo horário, uma reabertura, uma devolução ou outro responsável pedem resposta de novo.
 */
export function minhasMaximas<T extends Prov>(provs: T[], meu: (n: string) => boolean, setores: string[], acompanha = false) {
  return provs.flatMap((p) => {
    if (!maximaAberta(p)) return [];
    const faz = meu(p.responsavel || p.para);
    const apoio = !faz && p.apoios.some(meu);
    const fila = !p.para && !p.responsavel && setores.includes(p.setorDestino);
    if (!faz && !apoio && !fila && !acompanha) return [];
    if (meu(p.por) && !faz && !acompanha) return []; // quem pediu já sabe; o juiz e a assessoria veem também as que pediram
    let resposta: "" | "sim" | "nao" = "";
    for (const h of p.historico) {
      if (ZERA.includes(h.situacao) || (h.situacao === "editada" && /máxima urgência, até/.test(h.nota))) resposta = "";
      else if (meu(h.por) && h.situacao !== "pendente" && h.situacao !== "editada") resposta = h.nota.startsWith(NAO_CONSIGO) ? "nao" : "sim";
    }
    return [{ ...p, resposta, apoio, fila, fecha: !faz && !apoio }];
  }).sort((a, b) => a.limite!.localeCompare(b.limite!));
}
