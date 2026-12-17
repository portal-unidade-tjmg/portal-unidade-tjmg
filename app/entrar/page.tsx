import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authConfigured, demoMode } from "@/lib/config";
import { getUnidade } from "@/lib/unidade";
import { entrar, entrarNaInfancia, entrarNaMesa, entrarNasProvidencias, entrarOAB, entrarRede } from "@/app/acoes";
import { isAllowed } from "@/lib/acessos";
import { FormEntrada } from "@/components/entrada/FormEntrada";

export const metadata: Metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

/** Destinos aceitos em /entrar?para=… (links dos e-mails do portal); qualquer outro valor é ignorado. */
const DESTINOS = new Map([
  ["mesa", { rota: "/mesa", acao: entrarNaMesa }],
  ["infancia", { rota: "/infancia", acao: entrarNaInfancia }],
  ["providencias", { rota: "/providencias", acao: entrarNasProvidencias }],
]);

const ERROS: Record<string, string> = {
  AccessDenied: "Este e-mail ainda não tem acesso à área da equipe. Peça ao gabinete para incluí-lo na lista.",
  config: "O login do portal ainda não foi configurado. Avise o gabinete.",
};

export default async function Entrar({ searchParams }: { searchParams: Promise<{ error?: string; erro?: string; para?: string | string[] }> }) {
  const sp = await searchParams;
  const destino = DESTINOS.get(String(sp.para || ""));
  if (demoMode) redirect(destino?.rota || "/");
  if (destino && authConfigured) {
    const { auth } = await import("@/auth");
    if (await isAllowed((await auth())?.user?.email)) redirect(destino.rota);
  }
  const codigo = sp.erro || sp.error;
  const u = await getUnidade();
  const msg = codigo ? ERROS[codigo] || "Não foi possível entrar. Tente de novo." : null;

  // Entrada em duas colunas: à esquerda, as boas-vindas e a escolha do painel com um botão só do Google; à direita, a
  // imagem de fundo do Início (some no celular). Troque public/inicio-serra.svg por uma foto da comarca, se quiser.
  return (
    <div className="entr">
      <section className="entr-col">
        <div className="entr-topo entr-in">
          <span className="entr-marca"><span>TJMG</span><b>{u.comarca || u.nomeCurto}</b></span>
          <a className="entr-priv" href="/privacidade">Privacidade</a>
        </div>
        <main className="entr-meio">
          <div className="entr-caixa">
            <span className="entr-etq entr-in" style={{ ["--d" as string]: "100ms" }}>Portal dos Servidores</span>
            <h1 className="entr-tt entr-in" style={{ ["--d" as string]: "200ms" }}>Boas-vindas.<span>Por onde você entra?</span></h1>
            <p className="entr-desc entr-in" style={{ ["--d" as string]: "300ms" }}>Escolha o seu painel e continue com a sua conta Google.</p>
            <FormEntrada equipe={destino?.acao || entrar} advocacia={entrarOAB} rede={u.redeInfancia ? entrarRede : undefined} erro={msg} ativo={authConfigured} />
          </div>
        </main>
      </section>
      <div className="entr-pint" aria-hidden="true"><div /></div>
    </div>
  );
}
