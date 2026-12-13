import { NextResponse } from "next/server";
import { requireUser } from "@/lib/user";
import { buscar } from "@/lib/busca";

export const dynamic = "force-dynamic";

/** Busca ao vivo do menu: devolve até 8 resultados para o que já foi digitado. */
export async function GET(req: Request) {
  await requireUser();
  const q = (new URL(req.url).searchParams.get("q") || "").slice(0, 80);
  const res = await buscar(q, 8);
  return NextResponse.json({ q, res }, { headers: { "Cache-Control": "private, no-store" } });
}
