import type { Metadata } from "next";
import Link from "next/link";
import { config } from "@/lib/config";
import { RODADAS, URGENCIAS } from "@/lib/conteudo";
import { lerFormulario } from "@/lib/formulario";
import { nomeCadastrado } from "@/lib/acessos";
import { requireUser } from "@/lib/user";
import { FormPedido, type OpcaoUrgencia } from "./FormPedido";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Pedir assinatura" };

const PADRAO = {
  sistemas: ["eproc", "PJe", "SEEU", "SEI", "BNMP", "Depox"],
  atos: ["Despacho", "Decisão", "Sentença", "Alvará", "Mandado", "Ofício", "Carta precatória", "Guia de execução", "Certidão"],
  urgencias: [
    "🔴 Réu preso / alvará de soltura",
    "🔴 Liminar / tutela de urgência",
    "🔴 CGJ/CNJ",
    "🟠 Prazo vence hoje",
    "🟡 Audiência próxima",
  ],
};

const EXTRA: Record<string, { quando: string; prazo: string }> = {
  "CGJ/CNJ": { quando: "Determinação, prazo ou pedido de informações da Corregedoria ou do CNJ", prazo: "Imediato. O juiz recebe aviso por e-mail." },
};

function urgenciaDe(valor: string): OpcaoUrgencia {
  const rotulo = valor.replace(/^[^\p{L}\p{N}]+/u, "").trim();
  const cor = valor.startsWith("🔴") ? "urgente" : valor.startsWith("🟠") ? "hoje" : "atencao";
  const u = URGENCIAS.find((x) => x.nome.toLowerCase() === rotulo.toLowerCase());
  const info = u ? { quando: u.quando, prazo: u.prazo } : EXTRA[rotulo] || { quando: "", prazo: "" };
  return { valor, rotulo, cor, ...info };
}

export default async function Pedir() {
  const [user, est] = await Promise.all([requireUser(), lerFormulario()]);
  const nome = (await nomeCadastrado(user.email)) || (user.demo ? "" : user.name);
  const sistemas = est?.sistema?.opcoes.length ? est.sistema.opcoes : PADRAO.sistemas;
  const atos = est?.ato?.opcoes.length ? est.ato.opcoes : PADRAO.atos;
  const urgencias = (est?.urgencia?.opcoes.length ? est.urgencia.opcoes : PADRAO.urgencias).map(urgenciaDe);

  return (
    <main className="pagina estreita">
      <div>
        <TituloPagina etq="Assinaturas" a="Pedir" b="uma assinatura." />
        <p className="sub">
          Deixe o documento pronto na tarefa de assinatura do sistema e faça o pedido aqui. Escolha se ele vai direto ao juiz
          ou passa antes pela conferência da Chefe de Secretaria. Pedidos por mensagem ou pessoalmente não entram na fila.
        </p>
      </div>

      <FormPedido
        nomeInicial={nome}
        sistemas={sistemas}
        sistemaOutro={est?.sistema?.outro ?? true}
        atos={atos}
        atoOutro={est?.ato?.outro ?? true}
        urgencias={urgencias}
      />

      <p className="muted rodape-pedido">
        Rodadas de assinatura: {RODADAS}. Marcar como urgente o que não é urgente atrasa os pedidos urgentes dos colegas.
        Os pedidos entram na <Link href="/assinaturas">fila de assinaturas</Link>.
        {config.formUrl && (
          <>
            {" "}Se esta página falhar, use o{" "}
            <a href={config.formUrl} target="_blank" rel="noopener noreferrer">formulário do Google</a>.
          </>
        )}
      </p>
    </main>
  );
}
