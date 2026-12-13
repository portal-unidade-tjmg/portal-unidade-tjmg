import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { ehAdmin } from "@/lib/papel";
import { listarUsuarios } from "@/lib/usuarios";
import { Vazio } from "@/components/Vazio";
import { LinhaUsuario, NovoUsuario } from "@/components/Usuarios";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Usuários" };
export const dynamic = "force-dynamic";

export default async function Usuarios() {
  const u = await requireUser();
  if (!ehAdmin(u)) {
    return (
      <main className="pagina">
        <TituloPagina etq="Administração" a="Usuários" b="e acessos." />
        <Vazio>Esta área é só do administrador do portal.</Vazio>
      </main>
    );
  }
  const lista = await listarUsuarios();
  const ordenada = (lista || []).slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Administração" a="Usuários" b="e acessos." />
        <p className="sub">Quem pode entrar no portal. Cadastre com o e-mail da conta Google da pessoa; o acesso vale em até 2 minutos.</p>
        <p className="sub">Prefira a tela <Link href="/pessoas">Pessoas</Link>: ela reúne acesso, aniversário, equipe e advogados, e mantém esta lista em sincronia.</p>
      </div>

      <section aria-labelledby="novo-usr" className="tom-verde">
        <h2 id="novo-usr" className="sec">Novo usuário</h2>
        <p className="sub">O cargo define o que a pessoa vê: <b>Juiz</b> abre a área do Magistrado; <b>Juiz visitante</b> lê tudo do dia a dia, sem alterar nada; <b>Chefe de Secretaria</b> abre a área da Chefia. Os demais entram como equipe.</p>
        <NovoUsuario />
      </section>

      <section aria-labelledby="lista-usr" className="tom-azul">
        <h2 id="lista-usr" className="sec">Com acesso ({ordenada.length})</h2>
        {!lista && <Vazio tom="erro">Não foi possível ler a lista agora. Tente de novo em instantes.</Vazio>}
        {lista && ordenada.length === 0 && <Vazio>Ninguém cadastrado ainda.</Vazio>}
        {ordenada.length > 0 && (
          <div className="tabela-rolar">
            <table className="tabela usr-tabela">
              <thead>
                <tr><th scope="col">Nome</th><th scope="col">E-mail</th><th scope="col">Cargo</th><th scope="col"><span className="sr-only">Ações</span></th></tr>
              </thead>
              <tbody>
                {ordenada.map((x) => <LinhaUsuario key={x.email} u={x} eu={x.email === u.email.toLowerCase()} />)}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
