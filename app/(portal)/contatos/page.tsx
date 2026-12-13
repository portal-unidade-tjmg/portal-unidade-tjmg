import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import { getContatos } from "@/lib/unidade";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Contatos" };

const Falta = () => <span className="pendente">a preencher</span>;

export default async function Contatos() {
  const contatos = await getContatos();
  await requireUser();
  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Contatos" a="Contatos" b="úteis." />
        <p className="sub">Telefones e e-mails usados no dia a dia da Vara.</p>
      </div>
      {contatos.map((g) => (
        <section key={g.grupo} aria-label={g.grupo}>
          <div className="tabela-rolar">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col" style={{ width: "40%" }}>{g.grupo}</th>
                  <th scope="col">Telefone</th>
                  <th scope="col">E-mail</th>
                  <th scope="col">Observação</th>
                </tr>
              </thead>
              <tbody>
                {g.itens.map((c) => (
                  <tr key={c.nome}>
                    <td style={{ fontWeight: 600 }}>{c.nome}</td>
                    <td className="tn">{c.tel ? <a href={`tel:${c.tel.replace(/\D/g, "")}`}>{c.tel}</a> : <Falta />}</td>
                    <td>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : <Falta />}</td>
                    <td className="muted">{c.obs || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </main>
  );
}
