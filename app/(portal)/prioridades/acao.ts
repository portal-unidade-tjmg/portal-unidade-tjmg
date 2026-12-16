"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { nomeCadastrado } from "@/lib/acessos";
import { agoraBrasilia, encaminharPrioridade, lerDespacho, listarDespachos, pedidosAvulsos } from "@/lib/despachos";
import { descreverHipotese } from "@/lib/hipoteses";
import { chaveAvulsa, chaveDespacho, nomesEquipe, registrarMovimento, SETORES, SITUACOES, type Situacao, encerrada } from "@/lib/tarefas";
import { auxiliaOJuiz, ehVisitante, perfil } from "@/lib/papel";

export type EstadoTarefa = { ok?: boolean; erro?: string; vez?: number };

const t = (f: FormData, k: string, max = 200) => String(f.get(k) || "").trim().slice(0, max);

export async function moverTarefa(antes: EstadoTarefa, f: FormData): Promise<EstadoTarefa> {
  const u = await requireUser();
  if (await ehVisitante(u)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = (await nomeCadastrado(u.email)) || u.name;
  const chave = t(f, "chave", 300);
  if (!chave) return { erro: "Processo não identificado." };

  const atalho = t(f, "atalho");
  let setor = t(f, "setor");
  let responsavel = t(f, "responsavel");
  let situacao = t(f, "situacao") as Situacao;

  if (atalho === "assumir") { responsavel = eu; if (!encerrada(situacao) && situacao !== "urgencia") situacao = "andamento"; }
  if (atalho === "finalizar") { situacao = "finalizado"; if (!responsavel) responsavel = eu; }
  // Não é prioridade legal: o advogado vê que o processo segue a ordem cronológica do art. 12 do CPC.
  if (atalho === "semprioridade") { situacao = "sem_prioridade"; if (!responsavel) responsavel = eu; }
  // Prioridade legal sem urgência demonstrada: segue a ordem das demais prioridades (art. 12, § 3º, do CPC).
  // Urgência concreta: o pedido continua aberto, marcado para o juiz; o advogado vê "Em apreciação".
  if (atalho === "urgencia") { situacao = "urgencia"; if (!responsavel) responsavel = eu; }
  if (atalho === "ordemprioridades") { situacao = "ordem_prioridades"; if (!responsavel) responsavel = eu; }
  if (atalho === "reabrir") situacao = responsavel ? "andamento" : "pendente";

  // Atribuir a um servidor: só o juiz; o escolhido passa a responsável e recebe aviso por e-mail.
  let avisar = false;
  if (atalho === "atribuir") {
    const pf = await perfil(u);
    if (!pf.magistrado) return { erro: "Só o juiz atribui a um servidor." };
    if (encerrada(situacao)) return { erro: "Este processo já foi analisado. Reabra antes de atribuir." };
    const alvo = t(f, "alvo", 120);
    if (!alvo) return { erro: "Escolha o servidor." };
    const nomes = await nomesEquipe();
    if (!nomes.includes(alvo)) return { erro: "Escolha um servidor da lista." };
    responsavel = alvo;
    if (situacao !== "urgencia") situacao = "andamento";
    avisar = true;
  }

  if (setor && !(SETORES as readonly string[]).includes(setor)) return { erro: "Setor inválido." };
  if (!(situacao in SITUACOES)) situacao = "pendente";
  if (situacao !== "pendente" && !responsavel) return { erro: "Escolha o servidor responsável." };

  const r = await registrarMovimento({
    chave,
    mes: t(f, "mes", 7),
    processo: t(f, "processo", 40),
    setor,
    responsavel,
    situacao,
    por: eu,
    avisar,
  });
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  revalidatePath("/prioridades");
  revalidatePath("/prioridades/historico");
  return { ok: true, vez: (antes.vez || 0) + 1 };
}

export type EstadoConversao = { ok?: boolean; erro?: string };

/** Converte um despacho da advocacia em pedido de prioridade (aba "Pedidos avulsos"). Só o juiz e quem trabalha na mesa dele. */
export async function converterDespacho(_: EstadoConversao, f: FormData): Promise<EstadoConversao> {
  const u = await requireUser();
  const pf = await perfil(u);
  if ((await ehVisitante(u)) || !(pf.magistrado || (await auxiliaOJuiz(u)))) return { erro: "Só o juiz e a assessoria dele convertem um despacho em prioridade." };
  const motivo = t(f, "motivo", 1200), setor = t(f, "setor"), responsavel = t(f, "responsavel", 120), hip = t(f, "hipotese", 20);
  if (!motivo) return { erro: "Informe o motivo da prioridade." };
  if (!(SETORES as readonly string[]).includes(setor)) return { erro: "Escolha o setor." };
  const hipotese = hip === "urgencia" ? "Urgência concreta reconhecida pelo juízo (art. 12, § 2º, IX, do CPC)" : descreverHipotese(hip, "");
  if (!hipotese) return { erro: "Escolha por que tem prioridade." };
  if (responsavel && !(await nomesEquipe()).includes(responsavel)) return { erro: "Escolha um servidor da lista." };

  // Os dados vêm da agenda, não do formulário.
  const lista = await listarDespachos("", 7);
  if (!lista) return { erro: "Não foi possível ler a agenda de despachos agora. Tente de novo em um minuto." };
  const d = lista.find((x) => x.id === t(f, "id", 300));
  if (!d) return { erro: "Este despacho não está mais na agenda. Recarregue a página." };
  if (!d.processo) return { erro: "Este despacho não tem número de processo." };
  const quando = agoraBrasilia(new Date(d.inicio)), num = (s: string) => s.replace(/\D/g, "");
  if ((await pedidosAvulsos(agoraBrasilia(new Date()).replace(/^\d\d\/(\d\d)\/(\d{4}).*$/, "$2-$1"))).some((a) => a.despacho.slice(0, 16) === quando && num(a.processo) === num(d.processo))) return { erro: "Este despacho já foi convertido. Veja em Pedidos avulsos." };
  const l = lerDespacho(d), eu = (await nomeCadastrado(u.email)) || u.name;
  const r = await encaminharPrioridade({ nome: l.nome, oab: l.oab, email: d.email, telefone: l.telefone, processo: d.processo, assunto: `[${hipotese}] ${motivo}`, despacho: d.inicio, por: eu });
  if (!r?.ok) return { erro: r?.erro || "Não foi possível converter agora. Tente de novo em alguns minutos." };
  revalidatePath("/prioridades");
  if (r.recebido) {
    const m = await registrarMovimento({ chave: chaveAvulsa(r.recebido, d.processo), mes: `${r.recebido.slice(6, 10)}-${r.recebido.slice(3, 5)}`, processo: d.processo, setor, responsavel, situacao: hip === "urgencia" ? "urgencia" : responsavel ? "andamento" : "pendente", por: eu, avisar: Boolean(responsavel) });
    if (!m.ok) return { erro: "O pedido foi criado, mas o setor e o responsável não foram gravados. Ajuste em Pedidos avulsos." };
  }
  return { ok: true };
}

/** Encerra (ou reabre) um despacho já realizado que não deixou providência. Grava em "Tarefas OAB"; a agenda não muda e o advogado não é avisado. */
export async function encerrarDespacho(id: string, reabrir = false): Promise<EstadoConversao> {
  const u = await requireUser();
  const pf = await perfil(u);
  if ((await ehVisitante(u)) || !(pf.magistrado || (await auxiliaOJuiz(u)))) return { erro: "Só o juiz e a assessoria dele encerram um despacho." };
  const lista = await listarDespachos("", 7);
  if (!lista) return { erro: "Não foi possível ler a agenda de despachos agora. Tente de novo em um minuto." };
  const d = lista.find((x) => x.id === id);
  if (!d) return { erro: "Este despacho não está mais na agenda. Recarregue a página." };
  if (Date.parse(d.inicio) > Date.now()) return { erro: "Este despacho ainda não aconteceu." };
  const eu = (await nomeCadastrado(u.email)) || u.name, quando = agoraBrasilia(new Date(d.inicio));
  const r = await registrarMovimento({ chave: chaveDespacho(d.id), mes: `${quando.slice(6, 10)}-${quando.slice(3, 5)}`, processo: d.processo, setor: "Gabinete", responsavel: eu, situacao: reabrir ? "pendente" : "finalizado", por: eu });
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  revalidatePath("/prioridades");
  return { ok: true };
}
