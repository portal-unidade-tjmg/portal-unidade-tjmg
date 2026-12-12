import { requireUser } from "@/lib/user";
import { paineisProdutividade, perfil } from "@/lib/papel";
import { getMovimento, paraCsv, recortar } from "@/lib/movimento";

export const dynamic = "force-dynamic";

/** Planilha (CSV) do Movimento do portal: o recorte aberto, a busca por processo ou o ano inteiro. */
export async function GET(req: Request) {
  const u = await requireUser();
  const pode = await paineisProdutividade(u);
  if (!pode.gabinete && !pode.secretaria && !pode.oficiais) return new Response("Acesso restrito.", { status: 403 });
  const magistrado = (await perfil(u)).magistrado;
  const url = new URL(req.url);
  const ver = (url.searchParams.get("ver") || "").slice(0, 200);
  const proc = (url.searchParams.get("proc") || "").slice(0, 40);
  const mv = await getMovimento();
  const rec = recortar(mv, ver, proc, magistrado);
  // Sem recorte: o ano inteiro. O detalhe por servidor só sai para o juiz (o recorte "s." já é negado acima).
  const itens = rec ? rec.itens : mv.itens;
  const nome = `movimento-do-portal-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(paraCsv(itens), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${nome}"`, "Cache-Control": "no-store" },
  });
}
