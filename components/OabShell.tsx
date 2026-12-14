import Link from "next/link";
import { demoMode } from "@/lib/config";
import { sairOAB } from "@/app/acoes";
import { MenuCircular, type ItemMenu } from "@/components/MenuCircular";
import { getUnidade } from "@/lib/unidade";

/** Menu da área da advocacia (13/12/2026): o mesmo menu circular do portal, com as páginas da advocacia. */
export const ITENS_OAB: ItemMenu[] = [
  { href: "/oab", nome: "Início", ic: "casa", desc: "Sua inscrição e o que dá para fazer" },
  { href: "/oab/despacho", nome: "Despacho", ic: "telefone", desc: "Despacho com o juiz em horário livre" },
  { href: "/oab/prioridades", nome: "Prioridade", ic: "balanca", desc: "Indicar prioridade de tramitação (dia 1º ao 9)" },
  { href: "/entrar", nome: "Entrada", ic: "volta", desc: "Página de entrada do portal" },
  { href: "/privacidade", nome: "Privacidade", ic: "escudo", desc: "Como o portal trata os dados" },
];

/** Moldura das páginas da advocacia: topo, faixa verde, conteúdo e rodapé. */
export async function OabShell({
  email,
  titulo,
  frase,
  lateral,
  voltar,
  children,
}: {
  email: string | null;
  titulo: string;
  frase: string;
  lateral?: React.ReactNode;
  voltar?: boolean;
  children: React.ReactNode;
}) {
  const u = await getUnidade();
  const { advogadoCadastrado } = await import("@/lib/oab");
  const cadastrado = await advogadoCadastrado(email).catch(() => false);
  return (
    // casca: a mesma pintura clara e as caixas de vidro do painel da equipe (14/12/2026)
    <div className="oab casca"><div className="casca-main">
      <header className="topo topo-d">
        <div className="topo-d-in">
          <MenuCircular itens={cadastrado ? ITENS_OAB : ITENS_OAB.filter((i) => i.href !== "/oab/prioridades")} aoSair={email && !demoMode ? sairOAB : undefined} podeSair={Boolean(email && !demoMode)} />
          <div className="id-d">
            <Link href="/oab" className="marca-d" aria-label={`Início da área da advocacia — TJMG, ${u.nome}`}><b>TJMG</b><i aria-hidden="true">·</i>{u.comarca || u.nomeCurto}</Link>
            <span className="eu-d" title={email || undefined}>
              Painel do Advogado
              {email && !demoMode && (
                <form action={sairOAB} className="sair-d">
                  <span aria-hidden="true">·</span>
                  <button type="submit">Sair</button>
                </form>
              )}
            </span>
          </div>
        </div>
      </header>

      <div className="faixa-hero">
        <div className="hero oab-hero">
          <div className="hero-txt">
            {voltar ? (
              <Link href="/oab" className="saudacao oab-voltar">Área da advocacia</Link>
            ) : (
              <p className="saudacao">Advocacia · {u.comarca ? `Comarca de ${u.comarca}/${u.uf}` : u.nome}</p>
            )}
            <h1 className="titulo-md">{titulo}</h1>
            <p className="frase">{frase}</p>
          </div>
          {lateral}
        </div>
      </div>

      <main className="pagina estreita oab-main">{children}</main>

      <footer className="rodape-simples">
        <div>
          <span>{u.nome} · {u.tribunal}</span>
          <span><a href="/privacidade">Privacidade</a></span>
        </div>
      </footer>
    </div></div>
  );
}

/** E-mail e nome de quem está logado (qualquer conta Google). */
export async function sessaoOAB(): Promise<{ email: string | null; nome: string }> {
  const { authConfigured } = await import("@/lib/config");
  if (demoMode) return { email: "demo@local", nome: "" };
  if (!authConfigured) return { email: null, nome: "" };
  const { auth } = await import("@/auth");
  const s = await auth();
  return { email: s?.user?.email || null, nome: s?.user?.name || "" };
}
