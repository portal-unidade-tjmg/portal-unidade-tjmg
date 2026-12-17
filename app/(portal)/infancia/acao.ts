"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { perfil } from "@/lib/papel";
import { gravarAgente, gravarRede, podeVerInfancia } from "@/lib/rede";
import { ORGAOS, type OpRede } from "@/lib/rede-tipos";

export type EstadoInfancia = { ok?: boolean; erro?: string; vez?: number };
const OPS: OpRede[] = ["gabinete", "secretaria", "ciencia", "devolver", "encerrar", "voltar"];
const t = (f: FormData, k: string, max = 120) => String(f.get(k) || "").trim().slice(0, max);

/** A equipe dá o destino de uma comunicação da Rede. A situação é conferida no Apps Script, dentro da trava. */
export async function moverRede(antes: EstadoInfancia, f: FormData): Promise<EstadoInfancia> {
  const u = await requireUser();
  if (!(await podeVerInfancia(u))) return { erro: "Você não tem acesso às comunicações da Rede." };
  const op = t(f, "op") as OpRede, id = t(f, "id", 40);
  if (!OPS.includes(op) || !id) return { erro: "Ação inválida." };
  const r = await gravarRede(op, { id, por: (await perfil(u)).nome });
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  for (const p of ["/infancia", "/mesa", "/rede"]) revalidatePath(p);
  return { ok: true, vez: (antes.vez || 0) + 1 };
}

/** Só o juiz e a Chefe de Secretaria cadastram ou retiram agentes da Rede. */
export async function cadastrarAgente(antes: EstadoInfancia, f: FormData): Promise<EstadoInfancia> {
  const u = await requireUser(), eu = await perfil(u);
  if (!eu.magistrado && !eu.chefia) return { erro: "Só o juiz e a Chefe de Secretaria cadastram agentes." };
  const op = t(f, "op"), email = t(f, "email").toLowerCase(), nome = t(f, "nome"), orgao = t(f, "orgao");
  if (op !== "incluirAgente" && op !== "retirarAgente") return { erro: "Ação inválida." };
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) return { erro: "Confira o e-mail." };
  if (op === "incluirAgente" && (nome.length < 3 || !ORGAOS.includes(orgao))) return { erro: "Informe o nome e o órgão." };
  const r = await gravarAgente(op, { email, nome, orgao }, eu.nome);
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  for (const p of ["/infancia", "/rede"]) revalidatePath(p);
  return { ok: true, vez: (antes.vez || 0) + 1 };
}
