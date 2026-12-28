import "server-only";
import { CIVEL, CONTATOS, CRIMINAL, DUVIDAS, MODELOS, SISTEMAS, URGENCIAS } from "@/lib/conteudo";
import { getFila } from "@/lib/dados";
import { getProvidencias } from "@/lib/providencias";
import { getFichas } from "@/lib/pessoas";
import { getAvisos } from "@/lib/avisos";
import { seguro } from "@/lib/seguro";
import { getAudienciasPreparo } from "@/lib/preparo";
import { TIPOS } from "@/lib/dados";
import { ddmm, hm } from "@/lib/datas";

/**
 * Busca do portal (13/12/2026): páginas, processos (fila de assinaturas e providências), pessoas,
 * avisos e os textos fixos (orientações, dúvidas, sistemas, contatos, modelos). Serve a página
 * /busca e a busca ao vivo do menu (/api/busca). Só número de processo, tipo de ato e o que o
 * portal já mostra; nada de dado de parte.
 */
export type ResBusca = { titulo: string; trecho: string; href: string; onde: string; externo?: boolean };

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const digitos = (s: string) => s.replace(/\D/g, "");

const PAGINAS: ResBusca[] = [
  { titulo: "Início", trecho: "Hoje, agenda, gabinete e notícias", href: "/", onde: "Página" },
  { titulo: "Pauta", trecho: "Audiências das próximas duas semanas", href: "/pauta", onde: "Página" },
  { titulo: "Preparo das audiências", trecho: "Lista de cada audiência", href: "/pauta/preparo", onde: "Página" },
  { titulo: "Assinaturas", trecho: "Fila de assinaturas por prioridade", href: "/assinaturas", onde: "Página" },
  { titulo: "Pedir assinatura", trecho: "Novo pedido de assinatura ao juiz", href: "/assinaturas/pedir", onde: "Página" },
  { titulo: "Providências", trecho: "Pedidos entre os setores", href: "/providencias", onde: "Página" },
  { titulo: "Compromissos", trecho: "Agenda do juiz", href: "/compromissos", onde: "Página" },
  { titulo: "OAB · prioridades", trecho: "Pedidos da advocacia", href: "/prioridades", onde: "Página" },
  { titulo: "Números", trecho: "Números do TJMG", href: "/numeros", onde: "Página" },
  { titulo: "Agendar despacho", trecho: "Despacho com advogado", href: "/despachos/agendar", onde: "Página" },
  { titulo: "Orientações", trecho: "Como fazemos na unidade", href: "/orientacoes", onde: "Página" },
  { titulo: "Modelos", trecho: "Termos, ofícios, mandados, editais", href: "/modelos", onde: "Página" },
  { titulo: "Dúvidas", trecho: "Perguntas de todo dia", href: "/duvidas", onde: "Página" },
  { titulo: "Sistemas", trecho: "eproc, PJe, SEEU e outros", href: "/sistemas", onde: "Página" },
  { titulo: "Equipe", trecho: "Quem é quem na unidade", href: "/equipe", onde: "Página" },
  { titulo: "Contatos", trecho: "Telefones e e-mails", href: "/contatos", onde: "Página" },
  { titulo: "Avisos", trecho: "Enviar aviso para o painel", href: "/avisos", onde: "Página" },
  { titulo: "Fotos da comarca", trecho: "Enviar foto", href: "/fotos", onde: "Página" },
];

function fixos(): ResBusca[] {
  const todos: ResBusca[] = [
    ...PAGINAS,
    ...CRIMINAL.map((d) => ({ titulo: `${d.cod ? d.cod + " " : ""}${d.titulo}`, trecho: d.texto, href: `/orientacoes${d.cod ? "#" + d.cod.toLowerCase() : ""}`, onde: "Orientações, criminal" })),
    ...CIVEL.map((d) => ({ titulo: `${d.cod} ${d.titulo}`, trecho: d.texto, href: `/orientacoes#${d.cod.toLowerCase()}`, onde: "Orientações, cível" })),
    ...DUVIDAS.flatMap((g) => g.itens.map((q) => ({ titulo: q.p, trecho: q.r, href: "/duvidas", onde: `Dúvidas, ${g.grupo.toLowerCase()}` }))),
    ...SISTEMAS.flatMap((g) => g.links.map((l) => ({ titulo: l.nome, trecho: l.desc, href: l.url, onde: "Sistemas", externo: true }))),
    ...CONTATOS.flatMap((g) => g.itens.map((c) => ({ titulo: c.nome, trecho: [c.tel, c.email, c.obs].filter(Boolean).join(", ") || g.grupo, href: "/contatos", onde: "Contatos" }))),
    ...MODELOS.map((m) => ({ titulo: `Modelos: ${m.nome}`, trecho: m.desc, href: "/modelos", onde: "Modelos" })),
    ...URGENCIAS.map((u) => ({ titulo: u.nome, trecho: `${u.quando}. ${u.prazo}`, href: "/assinaturas/pedir", onde: "Pedir assinatura" })),
  ];
  return todos;
}

async function vivos(): Promise<ResBusca[]> {
  const [fila, provs, fichas, avisos, auds] = await Promise.all([seguro(getFila()), seguro(getProvidencias()), seguro(getFichas()), seguro(getAvisos()), seguro(getAudienciasPreparo())]);
  return [
    ...(auds?.lista || []).filter((x) => x.aud.proc).map((x) => ({ titulo: x.aud.proc as string, trecho: `${TIPOS[x.aud.tipo]} · ${ddmm(x.dia)} às ${hm(x.aud.start)} · extrato da audiência`, href: `/extrato-audiencia/${encodeURIComponent(x.aud.id)}`, onde: "Audiências" })),
    ...(fila?.pedidos || []).map((p) => ({ titulo: p.processo, trecho: `${p.ato} · ${p.urgencia || "Normal"} · pedido por ${p.servidor}`, href: "/assinaturas", onde: "Fila de assinaturas" })),
    ...(provs || [])
      .filter((p) => p.situacao !== "finalizada" && p.situacao !== "cancelada")
      .map((p) => ({ titulo: p.processo || p.descricao.slice(0, 80), trecho: `${p.processo ? p.descricao.slice(0, 120) + " · " : ""}com ${p.para || p.setorDestino || "o setor"}`, href: "/providencias", onde: "Providências" })),
    ...(fichas || []).filter((f) => f.nome).map((f) => ({ titulo: f.nome, trecho: [f.cargo, f.setor, f.subsetor].filter(Boolean).join(" · "), href: "/equipe", onde: "Equipe" })),
    ...(avisos || []).filter((a) => a.situacao === "publicado").map((a) => ({ titulo: a.titulo, trecho: a.texto.slice(0, 140), href: "/avisos", onde: "Avisos" })),
  ];
}

/** Procura em tudo; cada termo precisa aparecer no título ou no trecho. Números comparam só os dígitos. */
export async function buscar(q: string, limite = 50): Promise<ResBusca[]> {
  const termos = norm(q).split(/\s+/).filter((t) => t.length > 1);
  if (!termos.length) return [];
  const indice = [...fixos(), ...(await vivos())];
  return indice
    .map((r) => {
      const tt = norm(r.titulo);
      const tx = norm(r.trecho);
      const dt = digitos(r.titulo);
      let score = 0;
      const ok = termos.every((t) => {
        const d = digitos(t);
        const emNumero = d.length >= 4 && dt.includes(d);
        const s = (tt.startsWith(t) ? 5 : tt.includes(t) ? 3 : 0) + (tx.includes(t) ? 1 : 0) + (emNumero ? 6 : 0);
        score += s;
        return s > 0;
      });
      return { r, ok, score: score + (r.onde === "Página" ? 2 : 0) };
    })
    .filter((x) => x.ok)
    .sort((a, b) => b.score - a.score)
    .slice(0, limite)
    .map((x) => x.r);
}
