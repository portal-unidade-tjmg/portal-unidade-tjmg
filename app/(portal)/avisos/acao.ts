"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { auxiliaOJuiz, ehVisitante, perfil as perfilDe } from "@/lib/papel";
import { CATEGORIAS, getAvisos, gravarAviso, type OpAviso } from "@/lib/avisos";

export type EstadoAviso = { ok?: boolean; erro?: string; vez?: number; publicado?: boolean };

/** Quem trabalha na mesa do juiz também valida avisos (16/12/2026). */
async function perfil(u: Awaited<ReturnType<typeof requireUser>>) {
  const eu = await perfilDe(u);
  return eu.magistrado || eu.visitante ? eu : { ...eu, magistrado: await auxiliaOJuiz(u) };
}

const t = (f: FormData, k: string, max = 300) => String(f.get(k) || "").trim().slice(0, max);

function revalidar() {
  for (const p of ["/", "/avisos", "/magistrado", "/mesa"]) revalidatePath(p);
}

/** Novo aviso (de qualquer pessoa) ou edição (do juiz ou do autor, enquanto aguarda). */
export async function salvarAviso(antes: EstadoAviso, f: FormData): Promise<EstadoAviso> {
  const u = await requireUser();
  if (await ehVisitante(u)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(u);
  const id = t(f, "id", 40);
  const d = {
    titulo: t(f, "titulo", 150),
    texto: t(f, "texto", 3000),
    categoria: t(f, "categoria", 40),
    validade: t(f, "validade", 10),
  };
  if (!d.titulo) return { erro: "Escreva o título do aviso." };
  if (d.categoria && !(CATEGORIAS as readonly string[]).includes(d.categoria)) return { erro: "Categoria inválida." };
  if (d.validade && !/^\d{4}-\d{2}-\d{2}$/.test(d.validade)) return { erro: "Data de validade inválida." };

  if (id) {
    const atual = (await getAvisos()).find((a) => a.id === id);
    if (!atual) return { erro: "Aviso não encontrado. Recarregue a página." };
    const meu = atual.email && atual.email === u.email.toLowerCase();
    if (!eu.magistrado && !(meu && (atual.situacao === "pendente" || eu.publicaDireto))) return { erro: "Você não pode alterar este aviso." };
    // "Editar e publicar" (juiz) publica junto.
    const op: OpAviso = eu.magistrado && t(f, "publicar") === "1" ? "publicar" : "editar";
    const r = await gravarAviso(op, { id, ...d, por: eu.nome, email: u.email.toLowerCase() });
    if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
    revalidar();
    return { ok: true, vez: (antes.vez || 0) + 1, publicado: op === "publicar" };
  }
  const r = await gravarAviso("enviar", { ...d, publicar: eu.publicaDireto, por: eu.nome, email: u.email.toLowerCase() });
  if (!r.ok) return { erro: r.erro || "Não foi possível enviar." };
  revalidar();
  return { ok: true, vez: (antes.vez || 0) + 1, publicado: eu.publicaDireto };
}

/** Publicar, recusar, marcar como cumprido ou excluir. */
export async function decidirAviso(antes: EstadoAviso, f: FormData): Promise<EstadoAviso> {
  const u = await requireUser();
  const eu = await perfil(u);
  const id = t(f, "id", 40);
  const op = t(f, "op") as OpAviso;
  if (!["publicar", "recusar", "cumprido", "retirar"].includes(op)) return { erro: "Ação inválida." };
  const atual = (await getAvisos()).find((a) => a.id === id);
  if (!atual) return { erro: "Aviso não encontrado. Recarregue a página." };
  const meu = atual.email && atual.email === u.email.toLowerCase();
  // Juiz decide tudo. Quem publica direto pode tirar do painel os próprios avisos.
  const pode = eu.magistrado || (meu && eu.publicaDireto && (op === "cumprido" || op === "retirar"));
  if (!pode) return { erro: "Só o juiz pode fazer isso." };
  const r = await gravarAviso(op, { id, motivo: t(f, "motivo", 300), por: eu.nome, email: u.email.toLowerCase() });
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  revalidar();
  return { ok: true, vez: (antes.vez || 0) + 1 };
}
