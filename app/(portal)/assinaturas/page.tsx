import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import Link from "next/link";
import { getFila } from "@/lib/dados";
import { seguro } from "@/lib/seguro";
import { ehMagistrado } from "@/lib/papel";
import { IconeCaneta } from "@/components/icones";
import { Vazio } from "@/components/Vazio";
import { FilaAssinaturas } from "@/components/FilaAssinaturas";
import { aguardando, listarConferencia } from "@/lib/conferencia";
import "./fila.css";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Assinaturas" };

export default async function Assinaturas() {
  const u = await requireUser();
  const [fila, confs, souJuiz] = await Promise.all([seguro(getFila()), listarConferencia(), ehMagistrado(u)]);
  const emConf = aguardando(confs).length;
  return (
    <main className="pagina">
      <div className="cabeca">
        <div>
          <TituloPagina etq="Assinaturas" a="Fila" b="de assinaturas." />
          <p className="sub">Pedidos ainda não assinados, na ordem de prioridade. Quando o juiz assina, o pedido sai desta lista.</p>
        </div>
        <Link href="/assinaturas/pedir" className="btn btn-urgente">
          <IconeCaneta size={17} />
          Pedir assinatura
        </Link>
      </div>
      {emConf > 0 && (
        <p className="conf-faixa">
          <b>{emConf === 1 ? "1 pedido em conferência" : `${emConf} pedidos em conferência`}</b> com a Chefe de Secretaria. Entram nesta fila assim que forem conferidos.
        </p>
      )}
      <section aria-labelledby="fila-t">
        <h2 id="fila-t" className="sec">Pedidos pendentes</h2>
        {!fila && <Vazio tom="erro">Não foi possível ler a fila agora. Tente de novo em alguns minutos.</Vazio>}
        {fila?.pedidos.length === 0 && <Vazio tom="ok">Nenhum pedido pendente. Tudo assinado.</Vazio>}
        {fila && fila.pedidos.length > 0 && <FilaAssinaturas pedidos={fila.pedidos} comBotao={souJuiz} />}
      </section>
    </main>
  );
}
