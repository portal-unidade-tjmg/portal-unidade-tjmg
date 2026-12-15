"use server";
import { enviarParaAssinatura } from "@/lib/pedidoAssinatura";
import { requireUser } from "@/lib/user";
import { ehVisitante } from "@/lib/papel";

export type Estado = {
  ok?: boolean;
  erro?: string;
  campos?: Record<string, string>;
  resumo?: { processo: string; ato: string; urgencia: string; sistema: string; conferencia?: boolean };
};

const txt = (f: FormData, k: string) => String(f.get(k) || "").trim().slice(0, 500);

export async function enviarPedido(_: Estado, f: FormData): Promise<Estado> {
  const user = await requireUser();
  if (await ehVisitante(user)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const campos = {
    destino: txt(f, "destino") === "conferencia" ? "conferencia" : "juiz",
    nome: txt(f, "nome"),
    sistema: txt(f, "sistema"),
    sistemaOutro: txt(f, "sistemaOutro"),
    processo: txt(f, "processo"),
    ato: txt(f, "ato"),
    atoOutro: txt(f, "atoOutro"),
    urgencia: txt(f, "urgencia"),
    obs: txt(f, "obs"),
  };
  const erro = await enviarParaAssinatura(campos, user.email);
  if (erro) return { erro, campos };
  const resumo = {
    processo: campos.processo,
    ato: campos.ato === "__outro__" ? campos.atoOutro : campos.ato,
    sistema: campos.sistema === "__outro__" ? campos.sistemaOutro : campos.sistema,
    urgencia: campos.urgencia,
    conferencia: campos.destino === "conferencia",
  };
  return { ok: true, resumo };
}
