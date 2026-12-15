import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { perfil } from "@/lib/papel";
import { nomesEquipe, nomesJuizes } from "@/lib/tarefas";
import { setoresProvidencia } from "@/lib/pessoas";
import { getProvidencias } from "@/lib/providencias";
import { ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import { ProvidenciasPedidas, ProvidenciasRecebidas } from "@/components/PainelProvidencias";
import { aguardando, listarConferencia, rotuloAto, rotuloSistema, rotuloUrgencia } from "@/lib/conferencia";
import { ListaConferencia } from "@/components/Conferencia";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Chefia da Secretaria" };

export default async function Chefia({ searchParams }: { searchParams: Promise<{ para?: string }> }) {
  const u = await requireUser();
  const eu = await perfil(u);
  if (!eu.chefia && !eu.magistrado) {
    return (
      <main className="pagina">
        <TituloPagina etq="Chefia" a="Conferência" b="antes da assinatura." />
        <Vazio>Esta área é da chefia da secretaria.</Vazio>
      </main>
    );
  }
  const [lista, equipe, sp, confs, setores, juizes] = await Promise.all([seguro(getProvidencias()), nomesEquipe(), searchParams, listarConferencia(), setoresProvidencia(), nomesJuizes()]);
  const emConf = aguardando(confs).map((p) => ({ id: p.id, recebido: p.recebido, urgencia: rotuloUrgencia(p.urgencia), urgente: /^🔴/.test(p.urgencia) || /preso|alvar|liminar|tutela|cgj|cnj/i.test(p.urgencia), ato: rotuloAto(p), sistema: rotuloSistema(p), processo: p.processo, nome: p.nome, obs: p.obs }));
  const hoje = ymd();
  const todas = lista || [];
  const minhas = eu.magistrado ? todas : todas.filter((p) => p.por === eu.nome);
  const conferir = minhas.filter((p) => p.situacao === "cumprida").length;
  const comEquipe = minhas.filter((p) => ["pendente", "andamento", "ajuste"].includes(p.situacao)).length;
  const vencidas = minhas.filter((p) => ["pendente", "andamento", "ajuste"].includes(p.situacao) && p.prazo && p.prazo < hoje).length;
  const filtro = sp.para && equipe.includes(sp.para) ? sp.para : "";

  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Chefia" a="Conferência" b="antes da assinatura." />
        <p className="sub">
          Confira os documentos antes da assinatura do juiz, peça providências à equipe e acompanhe o andamento.
          O juiz vê todas as providências.
        </p>
      </div>
      <ul className="mag-resumo">
        <li><a href="#conf" className={emConf.length ? "alerta" : ""}><b className="tn">{emConf.length}</b> {emConf.length === 1 ? "documento" : "documentos"} para conferir</a></li>
        <li><a href="#pd-cf" className={conferir ? "alerta" : ""}><b className="tn">{conferir}</b> {conferir === 1 ? "providência" : "providências"} para conferir</a></li>
        <li><a href="#pd-ab"><b className="tn">{comEquipe}</b> com a equipe</a></li>
        <li><a href="#pd-ab" className={vencidas ? "alerta" : ""}><b className="tn">{vencidas}</b> com prazo vencido</a></li>
        <li><Link href="/avisos">Publicar aviso no painel</Link></li>
      </ul>
      <ListaConferencia itens={emConf} />
      {!lista && <Vazio tom="erro">Não foi possível ler as providências agora.</Vazio>}
      <ProvidenciasPedidas eu={eu} lista={todas} equipe={equipe} setores={setores} juizes={juizes} hoje={hoje} filtro={filtro} rota="/chefia" />
      {todas.some((p) => p.para === eu.nome) && <ProvidenciasRecebidas eu={eu} lista={todas} hoje={hoje} titulo="Pedidas a você" />}
    </main>
  );
}
