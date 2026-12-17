import Link from "next/link";
import { demoMode } from "@/lib/config";
import { entrarRede, sairRede } from "@/app/acoes";
import { sessaoRede } from "@/lib/rede";
import { getUnidade } from "@/lib/unidade";
import { IconeGoogle } from "@/components/icones";
import { MenuCircular, type ItemMenu } from "@/components/MenuCircular";

const ITENS: ItemMenu[] = [
  { href: "/rede", nome: "Início", ic: "casa", desc: "O que o seu órgão já comunicou" },
  { href: "/rede/comunicar", nome: "Comunicar", ic: "aviso", desc: "Avisar que uma peça está nos autos" },
  { href: "/entrar", nome: "Entrada", ic: "volta", desc: "Página de entrada do portal" },
  { href: "/privacidade", nome: "Privacidade", ic: "escudo", desc: "Como o portal trata os dados" },
];

/** Moldura das páginas da Rede de proteção. Não usa nada da área da equipe: o agente não passa por requireUser. */
export async function RedeShell({ email, orgao, children }: { email: string | null; orgao?: string; children: React.ReactNode }) {
  const u = await getUnidade();
  const pode = Boolean(email && !demoMode);
  return (
    <div className="oab casca"><div className="casca-main">
      <header className="topo topo-d">
        <div className="topo-d-in">
          <MenuCircular itens={orgao ? ITENS : ITENS.filter((i) => i.href !== "/rede/comunicar")} aoSair={pode ? sairRede : undefined} podeSair={pode} />
          <div className="id-d">
            <Link href="/rede" className="marca-d" aria-label={`Início da Rede de proteção — TJMG, ${u.nome}`}><b>TJMG</b><i aria-hidden="true">·</i>{u.comarca || u.nomeCurto}</Link>
            <span className="eu-d" title={email || undefined}>{orgao || "Rede de proteção"}{pode && <form action={sairRede} className="sair-d"><span aria-hidden="true">·</span><button type="submit">Sair</button></form>}</span>
          </div>
        </div>
      </header>
      <main className="pagina oab-int">{children}</main>
      <footer className="rodape-simples"><div><span>{u.nome} · {u.tribunal}</span><span><Link href="/privacidade">Privacidade</Link></span></div></footer>
    </div></div>
  );
}

/** Porta fechada: sem login, sem cadastro, ou cadastro que não pôde ser lido. Devolve null quando o agente pode entrar. */
export function RedeFechada({ s }: { s: Awaited<ReturnType<typeof sessaoRede>> }) {
  return (
    <RedeShell email={s.email}>
      <div className="cab-pg"><div><h1>Infância e Juventude</h1><p className="sub">Área dos agentes da Rede de proteção, com acesso por cadastro.</p></div></div>
      <section className="rd-cx rd-fechada">
        {s.desligada ? <>
          <h2>Área não ativada nesta unidade</h2>
          <p>Para comunicar uma movimentação, fale com a Secretaria.</p>
        </> : !s.email ? <>
          <h2>Entre com a sua conta Google</h2>
          <p>Use o e-mail que o seu órgão informou ao Juízo.</p>
          <form action={entrarRede}><button className="btn btn-principal" type="submit"><IconeGoogle />Entrar com Google</button></form>
        </> : s.falhou ? <>
          <h2>Não foi possível conferir o seu cadastro agora</h2>
          <p>Tente de novo em um minuto.</p>
        </> : <>
          <h2>Este e-mail não está cadastrado</h2>
          <p>Você entrou como <b>{s.email}</b>. O seu órgão precisa informar este e-mail à Secretaria da unidade, que faz o cadastro.</p>
          <form action={sairRede}><button className="btn btn-linha" type="submit">Entrar com outra conta</button></form>
        </>}
      </section>
    </RedeShell>
  );
}
