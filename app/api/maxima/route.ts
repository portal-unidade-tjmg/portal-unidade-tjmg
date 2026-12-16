import { NextResponse } from "next/server";
import { requireUser } from "@/lib/user";
import { maximasDe } from "@/lib/maximasDe";

export const dynamic = "force-dynamic";

/** Máxima urgência: o que pede resposta ou já está com a pessoa. O navegador pergunta de minuto em minuto, em qualquer página. */
export async function GET() {
  const u = await requireUser();
  const cab = { headers: { "Cache-Control": "private, no-store" } };
  try {
    return NextResponse.json({ itens: (await maximasDe(u)).itens }, cab);
  } catch {
    return NextResponse.json({ erro: true }, { ...cab, status: 503 }); // falha de leitura: o navegador mantém o que já mostra
  }
}
