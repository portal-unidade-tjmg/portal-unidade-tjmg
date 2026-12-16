import { NextResponse } from "next/server";
import { requireUser } from "@/lib/user";
import { auxiliaOJuiz, ehMeuNome, ehVisitante, perfil } from "@/lib/papel";
import { setoresDe } from "@/lib/pessoas";
import { getProvidencias } from "@/lib/providencias";
import { minhasMaximas } from "@/lib/maxima";

export const dynamic = "force-dynamic";

/** Máxima urgência: o que pede resposta ou já está com a pessoa. O navegador pergunta de minuto em minuto, em qualquer página. */
export async function GET() {
  const u = await requireUser();
  const cab = { headers: { "Cache-Control": "private, no-store" } };
  if (await ehVisitante(u)) return NextResponse.json({ itens: [] }, cab);
  try {
    const provs = (await getProvidencias()).filter((p) => p.limite);
    if (!provs.length) return NextResponse.json({ itens: [] }, cab);
    const eu = await perfil(u);
    const meu = eu.magistrado ? await ehMeuNome(u, eu.nome) : (n: string) => n === eu.nome;
    const setores = eu.magistrado ? ["Juiz"] : await setoresDe(u.email);
    return NextResponse.json({ itens: minhasMaximas(provs, meu, setores, eu.magistrado || (await auxiliaOJuiz(u))) }, cab);
  } catch {
    return NextResponse.json({ erro: true }, { ...cab, status: 503 }); // falha de leitura: o navegador mantém o que já mostra
  }
}
