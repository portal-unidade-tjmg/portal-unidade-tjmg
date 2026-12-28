import { redirect } from "next/navigation";

/** A Minha mesa passou a ficar dentro do Início (24/12/2026). Os endereços antigos continuam valendo. */
export default async function MesaAntiga({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const q = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  redirect(q ? `/?${q}` : "/");
}
