import Link from "next/link";
import { TituloPagina } from "@/components/TituloPagina";
export default function NaoEncontrado() {
  return (
    <main className="pagina estreita">
      <TituloPagina etq="Erro" a="Página" b="não encontrada." />
      <p className="sub">O endereço pode ter mudado. <Link href="/">Voltar ao início</Link>.</p>
    </main>
  );
}
