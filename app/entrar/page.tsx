import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { authConfigured, demoMode } from "@/lib/config";
import { getUnidade } from "@/lib/unidade";
import { entrar } from "@/app/acoes";
import { IconeGoogle, IconeSeta } from "@/components/icones";

export const metadata: Metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

const ERROS: Record<string, string> = {
  AccessDenied: "Este e-mail ainda não tem acesso à área da equipe. Peça ao gabinete para incluí-lo na lista.",
  config: "O login do portal ainda não foi configurado. Avise o gabinete.",
};

export default async function Entrar({ searchParams }: { searchParams: Promise<{ error?: string; erro?: string }> }) {
  if (demoMode) redirect("/");
  const sp = await searchParams;
  const codigo = sp.erro || sp.error;
  const u = await getUnidade();
  const msg = codigo ? ERROS[codigo] || "Não foi possível entrar. Tente de novo." : null;

  // Entrada enxuta (aprovada em 13/12/2026): só as duas portas, sem excesso de informação.
  const acessar = (
    <>
      <span className="g-ic"><IconeGoogle /></span>
      <span>Acessar</span>
      <i aria-hidden="true"><IconeSeta size={15} /></i>
    </>
  );
  return (
    <div className="login-wrap rh-entrada">
      <header className="topo topo-d">
        <div className="topo-d-in" style={{ justifyContent: "flex-end" }}>
          <span className="id-d"><span className="marca-d"><b>TJMG</b><i aria-hidden="true">·</i>{u.comarca || u.nomeCurto}</span></span>
        </div>
      </header>

      <main className="rh-portas">
        <section className="rh-porta" aria-labelledby="porta-equipe">
          <div>
            <span className="etq-pg">Equipe</span>
            <h1 id="porta-equipe">Painel da equipe</h1>
            <p>Para magistrado, servidores e estagiários da Vara.</p>
          </div>
          {msg && <div className="erro" role="alert">{msg}</div>}
          {authConfigured ? (
            <form action={entrar}>
              <button className="btn-cristal" type="submit" aria-label="Acessar o painel da equipe com o Google">{acessar}</button>
            </form>
          ) : (
            <button className="btn-cristal" type="button" disabled aria-label="Acessar o painel da equipe com o Google">{acessar}</button>
          )}
        </section>

        <section className="rh-porta" aria-labelledby="porta-oab">
          <div>
            <span className="etq-pg">Advocacia</span>
            <h2 id="porta-oab">Painel da advocacia</h2>
            <p>Para advogados e advogadas com processo na Vara.</p>
          </div>
          <Link href="/oab" className="btn-cristal" aria-label="Acessar o painel da advocacia com o Google">{acessar}</Link>
        </section>
      </main>

      <footer className="rodape-simples">
        <div>
          <span>Acesso restrito a usuários cadastrados</span>
          <span><a href="/privacidade">Privacidade</a></span>
        </div>
      </footer>
    </div>
  );
}
