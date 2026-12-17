import "server-only";
import { cache } from "react";
import { config, googleConfigured } from "./config";
import { readSheet } from "./google";
import { CONTATOS, MODELOS, type Contato, type Modelo } from "./conteudo";
import type { Evento } from "./calendario";

/**
 * Dados da unidade judiciária. Vêm da aba "Unidade" da planilha do portal
 * (coluna A = campo, coluna B = valor). Nada disso fica no código: cada unidade
 * preenche a própria planilha e o mesmo código serve a todas.
 */
export type Unidade = {
  nome: string;
  nomeCurto: string;
  comarca: string;
  uf: string;
  sigla: string;
  tribunal: string;
  endereco: string;
  /** Ficha do Fórum na área da advocacia (14/12/2026): listas no formato "Secretaria: (31) 0000-0000; Gabinete: ...". */
  nomeForum: string;
  cep: string;
  horarioAtendimento: string;
  horarioCejusc: string;
  telefonesForum: string;
  emailsForum: string;
  linkVideo: string;
  pastaFotos: string;
  /** Planilha de produtividade do gabinete (link ou ID), uma aba por mês. Vazio = painel desligado. */
  planilhaProdutividade: string;
  publicamDireto: string[];
  /** Quem trabalha na mesa do juiz (e-mail ou nome completo, como na aba Acessos). Vazio = ninguém. */
  naMesaDoJuiz: string[];
  /** Infância e Juventude: porta da Rede de proteção na entrada e página /infancia. Desligado de fábrica. */
  redeInfancia: boolean;
  eventos: Evento[];
};

export const TRIBUNAL_PADRAO = "Tribunal de Justiça do Estado de Minas Gerais";

const PADRAO: Unidade = {
  nome: "Unidade Judiciária",
  nomeCurto: "Unidade Judiciária",
  comarca: "",
  uf: "MG",
  sigla: "TJ",
  tribunal: TRIBUNAL_PADRAO,
  endereco: "",
  nomeForum: "",
  cep: "",
  horarioAtendimento: "",
  horarioCejusc: "",
  telefonesForum: "",
  emailsForum: "",
  linkVideo: "",
  pastaFotos: "",
  planilhaProdutividade: "",
  publicamDireto: [],
  naMesaDoJuiz: [],
  redeInfancia: false,
  eventos: [],
};

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Converte "dd/mm/aaaa", "aaaa-mm-dd" ou "dd/mm" (todo ano) em aaaa-mm-dd. */
function data(s: string, ano?: number): string {
  const t = s.trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return t;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (m && ano) return `${ano}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}

/** "29/01/2027 a 05/02/2027; 26/03/2027 a 02/04/2027" → eventos de plantão. */
function plantoes(v: string, nome: string): Evento[] {
  return v
    .split(/[;\n]+/)
    .map((p) => p.split(/\s+a\s+|\s*[–-]\s*(?=\d)/))
    .map(([i, f]) => ({ inicio: data(i || ""), fim: data(f || "") || undefined }))
    .filter((e) => e.inicio)
    .map((e) => ({ ...e, tipo: "plantao" as const, nome }));
}

export const getUnidade = cache(async (): Promise<Unidade> => {
  if (!googleConfigured || !config.sheetMuralId) return PADRAO;
  let rows: string[][] = [];
  try {
    rows = await readSheet(config.sheetMuralId, "Unidade!A2:B40", 300);
  } catch {
    return PADRAO;
  }
  const v: Record<string, string> = {};
  for (const r of rows) if (r[0]) v[sem(r[0])] = (r[1] || "").trim();
  const pega = (...k: string[]) => k.map((x) => v[x]).find(Boolean) || "";
  const nome = pega("nome da unidade") || PADRAO.nome;
  const comarca = pega("comarca");
  const eventos: Evento[] = [];
  const aniv = pega("aniversario do municipio (dd/mm)", "aniversario do municipio");
  if (aniv) {
    const ano = new Date().getFullYear();
    for (const a of [ano - 1, ano, ano + 1]) {
      const d = data(aniv, a);
      if (d) eventos.push({ inicio: d, tipo: "municipal", nome: `Aniversário de ${comarca || "município"}` });
    }
  }
  eventos.push(...plantoes(pega("plantoes", "plantoes (datas)"), `Plantão${comarca ? " de " + comarca : ""}`));
  const extras = pega("outros feriados municipais (dd/mm/aaaa nome; ...)", "outros feriados municipais");
  for (const item of extras.split(/;+/)) {
    const m = item.trim().match(/^(\S+)\s+(.+)$/);
    const d = m ? data(m[1]) : "";
    if (d) eventos.push({ inicio: d, tipo: "municipal", nome: m![2] });
  }
  return {
    nome,
    nomeCurto: pega("nome curto") || nome,
    comarca,
    uf: pega("uf") || "MG",
    sigla: (pega("sigla (2 letras)", "sigla") || PADRAO.sigla).slice(0, 3).toUpperCase(),
    tribunal: pega("tribunal") || TRIBUNAL_PADRAO,
    endereco: pega("endereco do forum"),
    nomeForum: pega("nome do forum"),
    cep: pega("cep"),
    horarioAtendimento: pega("horario de atendimento"),
    horarioCejusc: pega("horario do cejusc"),
    telefonesForum: pega("telefones (rotulo: numero; ...)", "telefones"),
    emailsForum: pega("e-mails (rotulo: endereco; ...)", "e-mails", "emails"),
    linkVideo: pega("link de videoconferencia do juiz", "link de videoconferencia"),
    pastaFotos: pega("pasta de fotos (drive)", "pasta de fotos"),
    planilhaProdutividade: (pega("planilha de produtividade do gabinete").match(/[-\w]{30,}/) || [""])[0],
    publicamDireto: pega("publicam avisos sem validacao (nomes)", "publicam avisos sem validacao")
      .split(/[,;\n]+/)
      .map(sem)
      .filter(Boolean),
    naMesaDoJuiz: pega("trabalham na mesa do juiz (e-mails)", "trabalham na mesa do juiz", "trabalha na mesa do juiz")
      .split(/[,;\n]+/)
      .map(sem)
      .filter(Boolean),
    redeInfancia: /^(sim|s|ligado|x)$/.test(sem(pega("comunicacoes da rede (infancia)", "comunicacoes da rede"))),
    eventos,
  };
});

/** Contatos: aba "Contatos" (Grupo, Nome, Telefone, E-mail, Observação). Sem a aba, usa a lista-base. */
export async function getContatos(): Promise<{ grupo: string; itens: Contato[] }[]> {
  if (!googleConfigured || !config.sheetMuralId) return CONTATOS;
  try {
    const rows = (await readSheet(config.sheetMuralId, "Contatos!A2:E300", 300)).filter((r) => r[1]);
    if (!rows.length) return CONTATOS;
    const grupos = new Map<string, Contato[]>();
    for (const r of rows) {
      const g = (r[0] || "Outros").trim();
      if (!grupos.has(g)) grupos.set(g, []);
      grupos.get(g)!.push({ nome: r[1].trim(), tel: (r[2] || "").trim(), email: (r[3] || "").trim(), obs: (r[4] || "").trim() || undefined });
    }
    return [...grupos].map(([grupo, itens]) => ({ grupo, itens }));
  } catch {
    return CONTATOS;
  }
}

/** Modelos: aba "Modelos" (Sigla, Nome, Descrição, Link da pasta). Sem a aba, usa a lista-base sem links. */
export async function getModelos(): Promise<Modelo[]> {
  if (!googleConfigured || !config.sheetMuralId) return MODELOS;
  try {
    const rows = (await readSheet(config.sheetMuralId, "Modelos!A2:D60", 300)).filter((r) => r[1]);
    if (!rows.length) return MODELOS;
    return rows.map((r) => ({ sigla: (r[0] || "").trim(), nome: r[1].trim(), desc: (r[2] || "").trim(), url: (r[3] || "").trim() }));
  } catch {
    return MODELOS;
  }
}
