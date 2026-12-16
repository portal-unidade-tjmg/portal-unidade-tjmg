"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { getNotas, gravarNota } from "@/lib/notas";
import { auxiliaOJuiz, juizTitular } from "@/lib/papel";
import { aoVivo } from "@/lib/google";

export type EstadoNota = { ok?: boolean; erro?: string; vez?: number };

/**
 * Notas pessoais da Minha mesa: cada um só mexe nas próprias (o e-mail vem da sessão). Exceção: quem trabalha na mesa
 * do juiz mexe também nas dele (16/12/2026).
 */
export async function mudarNota(_prev: EstadoNota, f: FormData): Promise<EstadoNota> {
  const u = await requireUser();
  const op = String(f.get("op") || "");
  if (op !== "criar" && op !== "alternar" && op !== "apagar") return { erro: "Operação inválida.", vez: Date.now() };
  const id = String(f.get("id") || "").trim().slice(0, 20) || undefined;
  let dono = u.email;
  if (f.get("de") === "juiz") {
    const titular = (await auxiliaOJuiz(u)) ? await juizTitular() : null;
    if (!titular) return { erro: "Estas anotações são do juiz.", vez: Date.now() };
    const { emails } = titular;
    dono = emails[0];
    // o juiz pode ter mais de uma conta: a anotação existente é gravada na conta em que está
    if (id) for (const e of emails.slice(1)) if ((await aoVivo(() => getNotas(e)))?.some((n) => n.id === id)) dono = e;
  }
  const r = await gravarNota(op, dono, {
    id,
    texto: String(f.get("texto") || "").trim().slice(0, 500) || undefined,
    prazo: String(f.get("prazo") || "").trim().slice(0, 10) || undefined,
  });
  if (r.ok) revalidatePath("/mesa");
  return { ...r, vez: Date.now() };
}
