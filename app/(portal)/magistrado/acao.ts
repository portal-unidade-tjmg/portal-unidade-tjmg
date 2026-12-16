"use server";
import { aoVivo } from "@/lib/google";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { ehMagistrado } from "@/lib/papel";
import { demoMode } from "@/lib/config";
import { chamar } from "@/lib/despachos";

export type EstadoAssin = { ok?: boolean; erro?: string; finalizou?: boolean };

const t = (f: FormData, k: string, max = 200) => String(f.get(k) || "").trim().slice(0, max);

/** Assinado o documento, a providência que o pediu está conferida: finaliza sozinha. Nunca atrapalha a assinatura. */
async function finalizarPelaAssinatura(u: Awaited<ReturnType<typeof requireUser>>, pedido: { recebido: string; processo: string; ato: string }) {
  try {
    const [{ getProvidencias, gravarProvidencia }, { daAssinatura }, { perfil }] = await Promise.all([import("@/lib/providencias"), import("@/lib/assinatura-prov"), import("@/lib/papel")]);
    const lidas = await aoVivo(getProvidencias);
    const p = lidas && daAssinatura(lidas, pedido);
    if (!p) return false;
    const r = await gravarProvidencia("situacao", { id: p.id, situacao: "finalizada", nota: "Finalizada pela assinatura do juiz", por: (await perfil(u)).nome });
    if (r.ok) for (const x of ["/mesa", "/providencias", "/chefia", "/"]) revalidatePath(x);
    return Boolean(r.ok);
  } catch {
    return false;
  }
}

/** Marca um pedido da fila como assinado: a linha vai para a aba "Assinados" da planilha. */
export async function marcarAssinado(_: EstadoAssin, f: FormData): Promise<EstadoAssin> {
  const u = await requireUser();
  if (!(await ehMagistrado(u))) return { erro: "Só o juiz pode marcar como assinado." };
  // Campos longos de verdade existem (ex.: dois processos num pedido só): não cortar, senão a planilha não acha a linha.
  const pedido = { recebido: t(f, "recebido", 40), processo: t(f, "processo", 400), ato: t(f, "ato", 500) };
  if (!pedido.processo) return { erro: "Pedido não identificado." };
  if (demoMode) return { ok: true, finalizou: await finalizarPelaAssinatura(u, pedido) };
  const r = await chamar<{ ok?: boolean; erro?: string }>({ acao: "assinado", ...pedido });
  if (!r) return { erro: "Não foi possível falar com a planilha agora. Tente de novo." };
  if (!r.ok) return { erro: r.erro || "Não foi possível marcar." };
  for (const p of ["/assinaturas", "/", "/magistrado"]) revalidatePath(p);
  return { ok: true, finalizou: await finalizarPelaAssinatura(u, pedido) };
}

/** Dias em que a advocacia só marca despacho por videoconferência. */
export async function incluirSemPresencial(f: FormData): Promise<void> {
  const u = await requireUser();
  if (!(await ehMagistrado(u))) return;
  const data = t(f, "data", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || demoMode) return;
  const { marcarSemPresencial } = await import("@/lib/despachos");
  const alcance = t(f, "alcance", 10) === "nada" ? "nada" as const : "video" as const;
  await marcarSemPresencial({ op: "incluir", data, ate: t(f, "ate", 10), motivo: t(f, "motivo", 120), por: u.name || u.email || "", alcance });
  for (const p of ["/magistrado", "/oab/despacho"]) revalidatePath(p);
}

export async function removerSemPresencial(f: FormData): Promise<void> {
  const u = await requireUser();
  if (!(await ehMagistrado(u))) return;
  const data = t(f, "data", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || demoMode) return;
  const { marcarSemPresencial } = await import("@/lib/despachos");
  await marcarSemPresencial({ op: "remover", data });
  for (const p of ["/magistrado", "/oab/despacho"]) revalidatePath(p);
}

/** O juiz cancela um despacho marcado pela advocacia (o advogado recebe e-mail). */
export async function cancelarDespachoJuiz(_: EstadoAssin, f: FormData): Promise<EstadoAssin> {
  const u = await requireUser();
  if (!(await ehMagistrado(u))) return { erro: "Só o juiz pode cancelar despachos." };
  const id = t(f, "id", 200);
  if (!id) return { erro: "Despacho não identificado." };
  if (demoMode) return { ok: true };
  const { cancelarDespacho } = await import("@/lib/despachos");
  const { perfil } = await import("@/lib/papel");
  const eu = await perfil(u);
  const r = await cancelarDespacho({ id, por: eu.nome, motivo: t(f, "motivo", 300) });
  if (!r) return { erro: "Não foi possível falar com a agenda agora. Tente de novo." };
  if (r.erro) return { erro: r.erro };
  for (const p of ["/magistrado", "/pauta", "/"]) revalidatePath(p);
  return { ok: true };
}

/** Catálogo de comandos das providências: só o administrador (o juiz) inclui e retira. */
export async function mudarCatalogo(_: EstadoAssin, f: FormData): Promise<EstadoAssin> {
  const u = await requireUser();
  const { ehAdmin, perfil } = await import("@/lib/papel");
  if (!ehAdmin(u)) return { erro: "Só o juiz administrador mexe no catálogo." };
  const op = t(f, "op", 10);
  const nome = t(f, "nome", 80);
  if ((op !== "incluir" && op !== "retirar") || !nome) return { erro: "Pedido inválido." };
  const { gravarComando } = await import("@/lib/eventos");
  const eu = await perfil(u);
  const r = await gravarComando(op as "incluir" | "retirar", nome, eu.nome);
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  for (const p of ["/magistrado", "/providencias", "/mesa"]) revalidatePath(p);
  return { ok: true };
}
