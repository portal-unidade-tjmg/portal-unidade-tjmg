import Link from "next/link";
import type { User } from "@/lib/user";
import { MenuCircular } from "./MenuCircular";
import { sair } from "@/app/acoes";
import { getUnidade } from "@/lib/unidade";
import { longDate, ymd } from "@/lib/datas";

/**
 * Cabeçalho discreto (13/12/2026): à esquerda, o botão "Menu" (menu circular);
 * à direita, "TJMG · comarca" e, embaixo, o nome e o cargo. A barra de menu, a marca grande, a busca
 * e o avatar saíram do topo: a busca e o "Sair" ficam dentro do menu.
 */
export async function Topo({ user, nome, magistrado = false, chefia = false, admin = false, produtividade = false, raioX = false, infancia = false, plantao = false }: { user: User; nome?: string; magistrado?: boolean; chefia?: boolean; admin?: boolean; produtividade?: boolean; raioX?: boolean; infancia?: boolean; plantao?: boolean }) {
  const u = await getUnidade();
  const lugar = u.comarca || u.nomeCurto;
  const cargo = magistrado ? "Juiz de Direito" : chefia ? "Chefia de Secretaria" : "";
  return (
    <header className="topo topo-d">
      <div className="topo-d-in">
        <div className="nv-so-celular"><MenuCircular magistrado={magistrado} chefia={chefia} admin={admin} produtividade={produtividade} raioX={raioX} infancia={infancia} plantao={plantao} podeSair={!user.demo} /></div>
        <form action="/busca" method="get" role="search" className="nv-busca">
          <span aria-hidden="true">⌕</span>
          <input type="search" name="q" placeholder="Buscar página, processo ou pessoa" aria-label="Buscar no portal" autoComplete="off" />
        </form>
        <div className="id-d">
          <Link href="/" className="marca-d" aria-label={`Início — TJMG, ${u.nome}`}><b>TJMG</b><i aria-hidden="true">·</i>{lugar}</Link>
          <span className="eu-d" title={user.email}>
            {nome || user.name}
            {cargo && <small> ({cargo})</small>}
            <small className="nv-data"> · {longDate(ymd())}</small>
            {!user.demo && (
              <form action={sair} className="sair-d">
                <span aria-hidden="true">·</span>
                <button type="submit">Sair</button>
              </form>
            )}
          </span>
        </div>
      </div>
    </header>
  );
}
