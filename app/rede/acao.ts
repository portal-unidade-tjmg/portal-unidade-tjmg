"use server";
import { revalidatePath } from "next/cache";
import { aoVivo, SEM_LEITURA } from "@/lib/google";
import { getRede, gravarRede, sessaoRede } from "@/lib/rede";
import { digitosProc, mascaraProc, processoValido, TIPOS } from "@/lib/rede-tipos";

export type EstadoRede = { ok?: boolean; erro?: string; resumo?: string; alerta?: boolean };

/** O agente comunica (ou corrige) uma peça juntada. Órgão e nome vêm do cadastro, e o alerta vem do tipo: nada disso é aceito do navegador. */
export async function comunicar(_: EstadoRede, f: FormData): Promise<EstadoRede> {
  const s = await aoVivo(sessaoRede);
  if (!s || s.falhou) return { erro: "Não foi possível conferir o seu cadastro agora. Tente de novo em um minuto." };
  if (s.desligada) return { erro: "As comunicações da Rede estão desligadas nesta unidade." };
  if (!s.agente) return { erro: "Este e-mail não está cadastrado. Fale com a Secretaria da unidade." };
  const t = (k: string) => String(f.get(k) || "").trim().slice(0, 200);
  if (t("juntada_feita") !== "sim") return { erro: "Junte a peça ao processo antes de comunicar." };
  const tipo = TIPOS[s.agente.orgao]?.find((x) => x.t === t("tipo"));
  if (!tipo) return { erro: "Escolha o que foi juntado." };
  if (!processoValido(t("processo"))) return { erro: "O número do processo não confere. Copie o número do sistema." };
  const doc = t("doc");
  if (!/^\d{1,15}$/.test(doc)) return { erro: "Informe o número do documento, só com algarismos." };
  const juntada = t("juntada"), hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(juntada) || Number.isNaN(Date.parse(juntada))) return { erro: "Informe a data da juntada." };
  if (juntada > hoje) return { erro: "A data da juntada não pode ser no futuro." };
  const id = t("id");
  if (id) {
    const lista = await aoVivo(getRede);
    if (!lista) return { erro: SEM_LEITURA };
    const c = lista.find((x) => x.id === id);
    if (!c || c.orgao !== s.agente.orgao) return { erro: "Comunicação não encontrada." };
  }
  const processo = mascaraProc(digitosProc(t("processo")));
  const r = await gravarRede(id ? "corrigir" : "comunicar", { id: id || undefined, por: s.agente.nome, email: s.agente.email, orgao: s.agente.orgao, tipo: tipo.t, alerta: Boolean(tipo.alerta), processo, doc, juntada });
  if (!r.ok) return { erro: r.erro || "Não foi possível enviar." };
  for (const p of ["/rede", "/infancia", "/mesa"]) revalidatePath(p);
  return { ok: true, alerta: Boolean(tipo.alerta), resumo: `${tipo.t}, processo ${processo}, documento ${doc}.` };
}
