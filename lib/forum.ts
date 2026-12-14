import "server-only";
import { getUnidade } from "./unidade";

/**
 * Ficha do Fórum para a área da advocacia (14/12/2026). Tudo vem da aba "Unidade" da planilha:
 * "Nome do fórum", "Endereço do fórum", "CEP", "Horário de atendimento", "Horário do CEJUSC",
 * "Telefones" e "E-mails" (estes dois no formato "Secretaria: ...; Gabinete: ..."). O que faltar aparece como "a confirmar".
 */
export type Contato = { rot: string; valor: string; obs?: string };
export type Forum = { nome: string; endereco: string; cep: string; mapa: string; horarios: Contato[]; telefones: Contato[]; emails: Contato[] };

const lista = (v: string, padrao: string[]): Contato[] => {
  const itens = v
    .split(/[;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const m = x.match(/^([^:]+):\s*(.*)$/);
      return m ? { rot: m[1].trim(), valor: m[2].trim() } : { rot: "", valor: x };
    });
  return itens.length ? itens : padrao.map((rot) => ({ rot, valor: "" }));
};

export async function getForum(): Promise<Forum> {
  const u = await getUnidade();
  const lugar = [u.endereco, u.comarca && `${u.comarca} ${u.uf}`].filter(Boolean).join(" ");
  return {
    nome: u.nomeForum,
    endereco: u.endereco,
    cep: u.cep,
    mapa: lugar ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}` : "",
    horarios: [
      { rot: "Atendimento ao público", valor: u.horarioAtendimento || "Segunda a sexta, das 12h às 18h" },
      ...(u.horarioCejusc ? [{ rot: "CEJUSC", valor: u.horarioCejusc }] : []),
    ],
    telefones: lista(u.telefonesForum, ["Secretaria", "Gabinete"]),
    emails: lista(u.emailsForum, ["Secretaria", "Gabinete"]),
  };
}
