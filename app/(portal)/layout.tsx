import Link from "next/link";
import { Topo } from "@/components/Topo";
import { Marca } from "@/components/Marca";
import { Recado } from "@/components/Recado";
import { MaximaUrgencia } from "@/components/MaximaUrgencia";
import { SISTEMAS } from "@/lib/conteudo";
import { requireUser } from "@/lib/user";
import { podeVerInfancia } from "@/lib/rede";
import { googleConfigured } from "@/lib/config";
import { acessoPlantao } from "@/lib/plantao-expedientes";
import { getFila } from "@/lib/dados";
import { acessoRaioX, paineisProdutividade, perfil } from "@/lib/papel";
import { Lateral } from "@/components/Lateral";
import { getUnidade } from "@/lib/unidade";

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const u = await getUnidade();
  const papeis = await perfil(user).catch(() => ({ nome: user.name, magistrado: false, chefia: false, admin: false, visitante: false }));
  const prod = await paineisProdutividade(user).catch(() => ({ gabinete: false, secretaria: false, oficiais: false }));
  const rx = await acessoRaioX(user).catch(() => ({ ver: false, enviar: false, atribuir: false }));
  // A faixa "Críticos agora" saiu de todas as páginas: a chamada fica só na linha do Início.
  const infancia = await podeVerInfancia(user).catch(() => false);
  const pl = await acessoPlantao(user).catch(() => null);
  const plantao = !!pl?.ve;
  // Selos da dock de atalhos: só a contagem do que depende de quem entrou; sem nomes nem números de processo.
  const nFila = papeis.magistrado ? await getFila().then((f) => f.pedidos.length).catch(() => 0) : 0;
  const selos: Record<string, number> = { "/assinaturas": nFila, "/plantao": pl?.ve ? pl.meu.assinar.length + pl.meu.minhas.length : 0 };
  const papel = [papeis.magistrado ? "Juiz de Direito" : papeis.visitante ? "Juiz visitante · leitura" : papeis.chefia ? "Chefia de Secretaria" : "", papeis.admin ? "administrador" : ""].filter(Boolean).join(", ");
  return (
    <div className="casca">
      <a href="#conteudo" className="skip">Pular para o conteúdo</a>
      <Lateral selos={selos} sigla={u.sigla} titulo={u.nomeCurto} sub={u.comarca ? `Comarca de ${u.comarca}` : "Portal dos Servidores"} nome={papeis.nome || user.name} papel={papel ? papel.charAt(0).toUpperCase() + papel.slice(1) : ""} magistrado={papeis.magistrado} chefia={papeis.chefia} admin={papeis.admin} produtividade={prod.gabinete || prod.secretaria || prod.oficiais} raioX={rx.ver} plantao={plantao} infancia={infancia} />
      <div className="casca-main">
      <Topo infancia={infancia} plantao={plantao} user={user} nome={papeis.nome} magistrado={papeis.magistrado} chefia={papeis.chefia} admin={papeis.admin} produtividade={prod.gabinete || prod.secretaria || prod.oficiais} raioX={rx.ver} />
      {(user.demo || !googleConfigured) && (
        <div className="faixa-demo" role="note">
          <div>
            {user.demo ? "Modo demonstração: login ainda não configurado. " : ""}
            {!googleConfigured ? "Pauta, fila e mural mostram dados de exemplo até a conexão com o Google ser feita." : ""}
          </div>
        </div>
      )}
      <div id="conteudo">{children}</div>
      <Recado />
      {!papeis.visitante && <MaximaUrgencia />}
      <footer className="rodape">
        <div className="rodape-in">
          <div className="rodape-marca">
            <Marca claro />
            <p>Portal interno dos servidores da {u.nome}.</p>
            <p className="rodape-aviso">Não publique peças processuais nem dados de partes neste portal.</p>
          </div>
          <nav aria-label="Atalhos do portal">
            <h2>Portal</h2>
            <Link href="/pauta">Pauta</Link>
            <Link href="/assinaturas">Assinaturas</Link>
            <Link href="/orientacoes">Orientações</Link>
            <Link href="/modelos">Modelos</Link>
            <Link href="/contatos">Contatos</Link>
          </nav>
          <nav aria-label="Sistemas processuais">
            <h2>Sistemas</h2>
            {SISTEMAS[0].links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.nome}</a>
            ))}
          </nav>
          <nav aria-label="Institucional">
            <h2>Institucional</h2>
            <a href="https://www.tjmg.jus.br/" target="_blank" rel="noreferrer">Portal TJMG</a>
            <Link href="/privacidade">Privacidade</Link>
          </nav>
        </div>
      </footer>
      </div>
    </div>
  );
}
