"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { nomeCadastrado } from "@/lib/acessos";
import { nomesEquipe, registrarMovimento, SETORES, SITUACOES, type Situacao, encerrada } from "@/lib/tarefas";
import { ehVisitante, perfil } from "@/lib/papel";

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
