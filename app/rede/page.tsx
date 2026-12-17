import type { Metadata } from "next";
import Link from "next/link";
import { getRede, sessaoRede } from "@/lib/rede";
import type { Comunicacao } from "@/lib/rede-tipos";
import { seguro } from "@/lib/seguro";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { AvisoLeitura } from "@/components/AvisoLeitura";
import { RedeFechada, RedeShell } from "@/components/RedeShell";
import { Vazio } from "@/components/Vazio";
import { AtualizarSozinha } from "@/components/mesa/AtualizarSozinha";

export const metadata: Metadata = { title: "Infância e Juventude · Rede" };
export const dynamic = "force-dynamic";

/** Só o que o agente pode ver: a situação da comunicação. Destino, responsável e histórico internos não saem daqui. */
function Item({ c }: { c: Comunicacao }) {
  const dev = c.sit === "devolvida", nova = c.sit === "nova";
  const passos: [string, string][] = dev
    ? [["Recebida", "feito"], ["Não localizada nos autos", "nao"], ["Encaminhada", ""]]
    : [["Recebida", "feito"], ["Conferência nos autos", nova ? "curso" : "feito"], ["Encaminhada", nova ? "" : "feito"]];
  return (
    <article className="bn">
      <h3 className="rd-t">{c.tipo}</h3>
      <div className="bn-proc">{c.processo}</div>
      <div className="pl-meta"><span>documento {c.doc}</span><span>juntado em {c.juntada.split("-").reverse().join("/")}</span><span>comunicado por <b>{c.por}</b> em {c.em}</span></div>
      {dev && <p className="comp-prov prov-ajuste">O documento não foi localizado neste processo. Confira o número do processo e do documento. <Link href={`/rede/comunicar?corrigir=${encodeURIComponent(c.id)}`}><b>Corrigir e reenviar</b></Link></p>}
      <ol className="bn-trilha rd-trilha" aria-label="Andamento">{passos.map(([t, k]) => <li key={t} className={k}>{t}</li>)}</ol>
    </article>
  );
}

/** Mesa do agente da Rede (17/12/2026): as comunicações do órgão dele e a situação de cada uma. */
export default async function MesaRede() {
  const s = await sessaoRede();
  if (!s.agente) return <RedeFechada s={s} />;
  const { orgao } = s.agente;
  const lista = (await seguro(getRede()))?.filter((c) => c.orgao === orgao) || null;
  const aba = (id: string, titulo: string, l: Comunicacao[], resumo: string, nada: string, alerta?: string): AbaPaisagem =>
    ({ id, titulo, n: l.length, resumo: l.length ? resumo : nada, alerta: l.length ? alerta : undefined, conteudo: <>{l.slice(0, 60).map((c) => <Item key={c.id} c={c} />)}</> });
  const em = (...x: Comunicacao["sit"][]) => (lista || []).filter((c) => x.includes(c.sit));
  const and = em("nova"), dev = em("devolvida"), fim = em("gabinete", "secretaria", "ciencia", "encerrada");
  return (
    <RedeShell email={s.email} orgao={orgao}>
      <AtualizarSozinha />
      <div className="cab-pg">
        <div><h1>Infância e Juventude</h1><p className="sub">A peça vai para os autos. Aqui você só avisa que ela está lá, para o Juízo ler logo.</p></div>
        <Link href="/rede/comunicar" className="btn btn-principal">Comunicar movimentação</Link>
      </div>
      <AvisoLeitura />
      <div className="rd-corpo">
        {!lista ? <Vazio tom="erro">Não foi possível ler as comunicações agora. Tente de novo em um minuto.</Vazio> : (
          <AbasPaisagem rotulo="Comunicações do seu órgão" inicial={dev.length ? "corrigir" : and.length ? "andamento" : ""} abas={[
            aba("andamento", "Em andamento", and, "Recebidas, em conferência", "Nada em andamento."),
            aba("corrigir", "Para corrigir", dev, "Documento não localizado nos autos", "Nada a corrigir.", "Corrigir e reenviar"),
            aba("encaminhadas", "Encaminhadas", fim, "Conferidas e encaminhadas", "Nenhuma ainda."),
          ]} />
        )}
        <p className="rd-pe">Você vê as comunicações do seu órgão. O que for decidido sai nos autos, com a intimação de sempre.</p>
      </div>
    </RedeShell>
  );
}
