import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { COMARCA_DAQUI, acessoPlantao, equipeNaEscala } from "@/lib/plantao-expedientes";
import { TituloPagina } from "@/components/TituloPagina";
import { Vazio } from "@/components/Vazio";
import { escala } from "../acao";

export const metadata: Metadata = { title: "Escala · Plantão" };
export const dynamic = "force-dynamic";

/**
 * Escala do plantão : quem da unidade trabalha no plantão. Incluir alguém acrescenta o nome à lista
 * "Servidor designado" da planilha (pelo Apps Script) e a pessoa passa a ver o Plantão no Portal.
 * Só o juiz administrador, a chefia de gabinete e a chefia de secretaria.
 */
export default async function EscalaPlantao({ searchParams }: { searchParams: Promise<{ feito?: string; erro?: string }> }) {
  const u = await requireUser();
  const [a, sp] = await Promise.all([acessoPlantao(u), searchParams]);
  const cab = <TituloPagina etq="Plantão" a="Escala" b="do plantão." />;
  if (!a.gestor) return <main className="pagina">{cab}<Vazio>A escala é cuidada pelo juiz administrador, pela chefia de gabinete e pela chefia de secretaria.</Vazio></main>;
  const { pessoas, lida } = await equipeNaEscala();
  const dentro = pessoas.filter((p) => p.dentro);
  return (
    <main className="pagina">
      {cab}
      <p className="aud-sub">Quem de {COMARCA_DAQUI} trabalha neste plantão. Só quem está aqui vê o Plantão no Portal e pode ser escolhido como servidor designado. As outras comarcas cuidam da própria escala, na planilha.</p>
      <nav className="nv-acoes" aria-label="Plantão"><Link href="/plantao">← Voltar ao plantão</Link></nav>
      {sp.feito && <p className="pl-feito-msg" role="status">{sp.feito.slice(0, 200)}</p>}
      {sp.erro && <p className="pl-erro" role="alert">{sp.erro.slice(0, 300)}</p>}
      {!lida ? <Vazio tom="erro">Não foi possível ler a lista da planilha do plantão agora. Tente de novo em um minuto.</Vazio> : (
        <>
          <ul className="nv-linhas pl-resumo"><li><span className="pl-fixo"><span className="lb">No plantão</span><span className="oq"><b>{dentro.length}</b> de {pessoas.length} pessoas da equipe</span><span className="ln" /></span></li></ul>
          <section className="aud-caixa pl-lista" aria-label="Equipe">
            {pessoas.map((p) => (
              <div className="aud-linha pl-exp pl-pessoa" key={p.nome}>
                <div>
                  <b>{p.nome}</b>
                  <small>{[p.cargo, p.setor, p.dentro ? (p.abertos ? `${p.abertos} em aberto` : "nada em aberto") : ""].filter(Boolean).join(" · ")}</small>
                </div>
                <div className="pl-lado">
                  <span className={`aud-chip ${p.dentro ? "aud-atencao" : "aud-neutro"}`}>{p.dentro ? "No plantão" : "Fora do plantão"}</span>
                  <form action={escala}>
                    <input type="hidden" name="nome" value={p.nome} /><input type="hidden" name="op" value={p.dentro ? "retirar" : "incluir"} />
                    <button type="submit" className="btn btn-linha pl-bt">{p.dentro ? "Retirar do plantão" : "Incluir no plantão"}</button>
                  </form>
                </div>
              </div>
            ))}
          </section>
          <p className="pl-pe">Os magistrados da escala continuam definidos na planilha. Quem entra por aqui passa a constar na lista da coluna &quot;Servidor designado&quot;; o atalho da aba Início da planilha, feito à mão para cada nome, não é criado.</p>
        </>
      )}
    </main>
  );
}
