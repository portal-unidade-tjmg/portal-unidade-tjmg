"use server";
import { authConfigured, demoMode } from "@/lib/config";
import { agendarDespacho, diasSemPresencial, encaminharPrioridade } from "@/lib/despachos";
import { descreverHipotese } from "@/lib/hipoteses";

export type EstadoDespacho = {
  ok?: boolean;
  erro?: string;
  inicio?: string; // despacho marcado
  email?: string;
  prioridade?: boolean; // pedido de prioridade encaminhado ao gabinete
  processo?: string;
  modalidade?: "video" | "presencial";
};

const txt = (f: FormData, k: string, max = 300) => String(f.get(k) || "").trim().slice(0, max);

export async function marcarDespacho(_: EstadoDespacho, f: FormData): Promise<EstadoDespacho> {
  let email = "demo@local";
  if (!demoMode) {
    if (!authConfigured) return { erro: "O login não está configurado." };
    const { auth } = await import("@/auth");
    const s = await auth();
    if (!s?.user?.email) return { erro: "Sua sessão expirou. Entre de novo com sua conta Google." };
    email = s.user.email;
  }
  const prioridade = f.get("prioridade") === "1";
  const comDespacho = !prioridade || f.get("quer_despacho") === "sim";
  const p = {
    inicio: comDespacho ? txt(f, "inicio", 40) : "",
    nome: txt(f, "nome", 150),
    oab: txt(f, "oab", 40),
    telefone: txt(f, "telefone", 30),
    processo: txt(f, "processo", 40),
    assunto: txt(f, "assunto", 500),
    email,
    modalidade: (f.get("modalidade") === "presencial" ? "presencial" : "video") as "video" | "presencial",
  };
  const falta: string[] = [];
  if (!p.nome) falta.push("seu nome");
  if (!p.oab) falta.push("o número da OAB");
  if (!p.processo) falta.push("o número do processo");
  const hipotese = prioridade ? descreverHipotese(txt(f, "hipotese", 20), txt(f, "dispositivo", 120)) : null;
  if (prioridade && !hipotese) {
    falta.push(f.get("hipotese") === "outra" ? "o dispositivo legal da prioridade" : "a hipótese legal de prioridade");
  }
  if (!p.assunto) falta.push(prioridade ? "a urgência do caso" : "o assunto do despacho");
  // Prioridade legal (15/12/2026): sem a urgência concreta, o processo segue a fila das prioridades (art. 12, § 3º, do CPC).
  else if (prioridade && p.assunto.length < 30) return { erro: "Descreva a urgência concreta do caso em pelo menos uma frase: sem ela, o processo segue a ordem das demais prioridades legais (art. 12, § 3º, do CPC)." };
  if (comDespacho && !p.inicio) falta.push("o horário");
  if (falta.length) return { erro: `Falta preencher ${falta.join(", ").replace(/, ([^,]*)$/, " e $1")}.` };
  if (comDespacho && p.modalidade === "presencial" && p.inicio) {
    const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(p.inicio));
    if ((await diasSemPresencial()).some((d) => d.data === dia)) {
      return { erro: "Neste dia o despacho é só por videoconferência. Escolha a videoconferência ou outro dia." };
    }
  }

  if (hipotese) p.assunto = `[${hipotese}] ${p.assunto}`.slice(0, 650);
  const base = { ok: true, email, prioridade, processo: p.processo, modalidade: p.modalidade };
  if (demoMode) return { ...base, inicio: p.inicio || undefined };

  let inicio: string | undefined;
  if (comDespacho) {
    const r = await agendarDespacho({ ...p, prioridade });
    if (!r) return { erro: "O agendamento está indisponível agora. Tente de novo em alguns minutos." };
    if (r.erro) return { erro: r.erro };
    inicio = r.inicio || p.inicio;
  }
  if (prioridade) {
    const { inicio: _i, modalidade: _m, ...resto } = p;
    const r = await encaminharPrioridade({ ...resto, despacho: inicio });
    if (!r?.ok) {
      if (inicio) return { ...base, inicio, prioridade: false, erro: "O despacho foi marcado, mas o pedido de prioridade não pôde ser encaminhado. Mencione-o no despacho." };
      return { erro: r?.erro || "Não foi possível encaminhar o pedido agora. Tente de novo em alguns minutos." };
    }
  }
  return { ...base, inicio };
}

export type EstadoCancelar = { ok?: boolean; erro?: string };

/** O próprio advogado cancela o despacho que marcou. */
export async function cancelarMeuDespacho(_: EstadoCancelar, f: FormData): Promise<EstadoCancelar> {
  const id = txt(f, "id", 200);
  if (!id) return { erro: "Despacho não identificado." };
  if (demoMode) return { ok: true };
  if (!authConfigured) return { erro: "O login não está configurado." };
  const { auth } = await import("@/auth");
  const s = await auth();
  const email = s?.user?.email?.toLowerCase();
  if (!email) return { erro: "Sua sessão expirou. Entre de novo com sua conta Google." };
  const { cancelarDespacho } = await import("@/lib/despachos");
  const r = await cancelarDespacho({ id, email, por: (s?.user?.name || email) + " (advogado)" });
  if (!r) return { erro: "Não foi possível cancelar agora. Tente de novo em alguns minutos." };
  if (r.erro) return { erro: r.erro };
  const { revalidatePath } = await import("next/cache");
  for (const p of ["/oab/despacho", "/pauta", "/", "/magistrado"]) revalidatePath(p);
  return { ok: true };
}
