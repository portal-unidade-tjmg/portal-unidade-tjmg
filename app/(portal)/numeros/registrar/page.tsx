import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { FormNumeros } from "./Form";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Registrar números do TJMG" };

export default async function Registrar({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireUser();
  const sp = await searchParams;
  return (
    <main className="pagina">
      <div className="sec-topo">
        <div>
          <TituloPagina etq="Números" a="Registrar" b="o mês." />
          <p className="sub">Usado pela coleta automática semanal. Se o mês já existir, os números são atualizados.</p>
        </div>
        <Link href="/numeros" className="btn btn-linha">Voltar aos números</Link>
      </div>
      <FormNumeros inicial={sp} />
    </main>
  );
}
