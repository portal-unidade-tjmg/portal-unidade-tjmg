import type { Metadata } from "next";
import Link from "next/link";
import { getUnidade } from "@/lib/unidade";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Privacidade" };

export default async function Privacidade() {
  const u = await getUnidade();
  return (
    <main className="pagina estreita">
      <div>
        <TituloPagina etq="Privacidade" a="Privacidade" b="e proteção de dados." />
        <p className="sub">Portal interno dos servidores da {u.nome}.</p>
      </div>
      <div className="prosa">
        <p>
          O login usa a sua conta Google apenas para confirmar seu nome e e-mail. O portal não lê seus e-mails, sua agenda,
          seus arquivos nem qualquer outro dado da sua conta.
        </p>
        <p>
          O acesso é restrito aos e-mails autorizados pelo gabinete. O portal não guarda dados pessoais além do registro de
          sessão no seu navegador, que expira em 12 horas ou quando você clica em Sair.
        </p>
        <p>
          Pauta, avisos, escala e fila de assinaturas são lidos de planilhas do gabinete, somente para exibição a usuários
          autorizados.
        </p>
        {u.redeInfancia && <p>
          Os agentes da Rede de proteção à infância e juventude entram por cadastro próprio e veem só as comunicações do seu
          órgão: tipo da peça, número do processo e do documento, data e situação. O portal guarda o nome, o e-mail e o órgão
          do agente; não recebe nome de criança, adolescente ou familiar, relato nem anexo.
        </p>}
        <p>Dúvidas: fale com o gabinete da Vara.</p>
        <p><Link href="/entrar">Voltar para a entrada</Link></p>
      </div>
    </main>
  );
}
