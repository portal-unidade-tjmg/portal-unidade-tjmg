"use server";
import { aoVivo, SEM_LEITURA } from "@/lib/google";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { ehVisitante, perfil } from "@/lib/papel";
import { getCompromissos, gravarCompromisso, SITUACOES_COMP, TIPOS_COMP, type SituacaoComp, type TipoComp } from "@/lib/compromissos";

export type EstadoComp = { ok?: boolean; erro?: string; vez?: number; agenda?: string };

const t = (f: FormData, k: string, max = 300) => String(f.get(k) || "").trim().slice(0, max);
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function revalidar() {
  for (const p of ["/compromissos", "/", "/pauta", "/magistrado"]) revalidatePath(p);
}

export async function salvarCompromisso(antes: EstadoComp, f: FormData): Promise<EstadoComp> {
  const u = await requireUser();
  if (await ehVisitante(u)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(u);
  const id = t(f, "id", 40);
  const d = {
    id: id || undefined,
    tipo: t(f, "tipo") as TipoComp,
    titulo: t(f, "titulo", 200),
    data: t(f, "data", 10),
    inicio: t(f, "inicio", 5),
    fim: t(f, "fim", 5),
    local: t(f, "local", 300),
    providencia: t(f, "providencia", 1000),
    processo: t(f, "processo", 40),
  };
  if (!(d.tipo in TIPOS_COMP)) return { erro: "Escolha o tipo de compromisso." };
  if (!d.titulo) return { erro: "Descreva o compromisso." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data)) return { erro: "Informe a data." };
  if (d.inicio && !HORA.test(d.inicio)) return { erro: "Horário de início inválido." };
  if (d.fim && !d.inicio) return { erro: "Informe também o horário de início." };
  if (d.fim && (!HORA.test(d.fim) || d.fim <= d.inicio)) return { erro: "O horário de término deve ser depois do início." };

  if (id) {
    const lidos = await aoVivo(getCompromissos);
    if (!lidos) return { erro: SEM_LEITURA };
    const atual = lidos.find((c) => c.id === id);
    if (!atual) return { erro: "Compromisso não encontrado. Recarregue a página." };
    if (!eu.magistrado && atual.email !== u.email.toLowerCase()) return { erro: "Só quem registrou ou o juiz pode alterar este compromisso." };
  }
  const r = await gravarCompromisso(id ? "editar" : "criar", { ...d, por: eu.nome, email: u.email.toLowerCase() });
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  revalidar();
  return { ok: true, vez: (antes.vez || 0) + 1, agenda: r.agenda };
}

export async function mudarSituacao(antes: EstadoComp, f: FormData): Promise<EstadoComp> {
  const u = await requireUser();
  if (await ehVisitante(u)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(u);
  const id = t(f, "id", 40);
  const situacao = t(f, "situacao") as SituacaoComp;
  if (!(situacao in SITUACOES_COMP)) return { erro: "Situação inválida." };
  const lidos = await aoVivo(getCompromissos);
  if (!lidos) return { erro: SEM_LEITURA };
  const atual = lidos.find((c) => c.id === id);
  if (!atual) return { erro: "Compromisso não encontrado. Recarregue a página." };
  if (situacao !== "concluido" && !eu.magistrado && atual.email !== u.email.toLowerCase()) {
    return { erro: "Só quem registrou ou o juiz pode cancelar ou reabrir." };
  }
  const r = await gravarCompromisso("situacao", { id, situacao, por: eu.nome, email: u.email.toLowerCase() });
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  revalidar();
  return { ok: true, vez: (antes.vez || 0) + 1 };
}
