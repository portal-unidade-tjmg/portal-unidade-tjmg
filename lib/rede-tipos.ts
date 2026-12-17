/**
 * Infância e Juventude: comunicações da Rede de proteção. Regras puras, também usadas no navegador.
 * O agente da Rede avisa que uma peça JÁ ESTÁ nos autos. Não há pedido avulso: nenhum campo de texto, nome ou anexo.
 * O que gera alerta é o tipo da peça, nunca a escolha do agente.
 */
export type SitRede = "nova" | "gabinete" | "secretaria" | "ciencia" | "encerrada" | "devolvida";
export type Comunicacao = {
  id: string; em: string; por: string; email: string; orgao: string; tipo: string; alerta: boolean; processo: string; doc: string; juntada: string;
  sit: SitRede; alteradoPor: string; alteradoEm: string; historico: { em: string; por: string; mov: string }[];
};
export type Agente = { email: string; nome: string; orgao: string };
export type OpRede = "comunicar" | "corrigir" | "gabinete" | "secretaria" | "ciencia" | "devolver" | "encerrar" | "voltar";
export type TipoPeca = { t: string; alerta?: boolean };

const OFICIO: TipoPeca = { t: "Resposta a ofício do Juízo" };
export const TIPOS: Record<string, TipoPeca[]> = {
  "Conselho Tutelar": [{ t: "Acolhimento emergencial comunicado", alerta: true }, { t: "Descumprimento de medida de proteção", alerta: true }, { t: "Relatório de acompanhamento" }, OFICIO],
  CREAS: [{ t: "Descumprimento de medida socioeducativa", alerta: true }, { t: "Plano individual de atendimento (PIA)" }, { t: "Relatório da medida socioeducativa" }, { t: "Relatório de acompanhamento da família" }, OFICIO],
  "Serviço de acolhimento": [{ t: "Acolhimento emergencial comunicado", alerta: true }, { t: "Evasão ou retorno", alerta: true }, { t: "Relatório trimestral de reavaliação" }, { t: "Plano individual de atendimento (PIA)" }, { t: "Relatório para reintegração familiar" }, OFICIO],
  Saúde: [{ t: "Relatório de atendimento" }, OFICIO],
  Educação: [{ t: "Informação escolar" }, { t: "Relatório de atendimento" }, OFICIO],
};
export const ORGAOS = Object.keys(TIPOS);

/** Situações em que cada passo vale e aonde leva. Conferido de novo no Apps Script, dentro da trava. */
export const PASSOS: Record<Exclude<OpRede, "comunicar">, [SitRede[], SitRede]> = {
  gabinete: [["nova"], "gabinete"], secretaria: [["nova"], "secretaria"], ciencia: [["nova"], "ciencia"], devolver: [["nova"], "devolvida"],
  encerrar: [["gabinete", "secretaria"], "encerrada"], voltar: [["gabinete", "secretaria", "ciencia", "encerrada", "devolvida"], "nova"], corrigir: [["devolvida"], "nova"],
};
export const VERBO_REDE: Record<string, string> = {
  comunicar: "comunicou", corrigir: "corrigiu e reenviou", gabinete: "conferiu e enviou ao gabinete", secretaria: "conferiu; a Secretaria cumpre",
  ciencia: "conferiu, só ciência", devolver: "não localizou nos autos", encerrar: "concluiu", voltar: "voltou para conferir",
};

export const digitosProc = (s: string) => s.replace(/\D/g, "").slice(0, 20);
export function mascaraProc(s: string) {
  const d = digitosProc(s), p = [d.slice(0, 7), d.slice(7, 9), d.slice(9, 13), d.slice(13, 14), d.slice(14, 16), d.slice(16)];
  return p.reduce((r, x, i) => (x ? r + (i === 0 ? "" : i === 1 ? "-" : ".") + x : r), "");
}
/** Número do TJMG com o dígito verificador certo (Res. CNJ 65/2008, módulo 97): pega o erro de digitação antes do envio. */
export function processoValido(s: string) {
  const d = s.replace(/\D/g, "");
  if (d.length !== 20 || d.slice(13, 16) !== "813") return false;
  return [...(d.slice(0, 7) + d.slice(9) + d.slice(7, 9))].reduce((r, c) => (r * 10 + Number(c)) % 97, 0) === 1;
}
