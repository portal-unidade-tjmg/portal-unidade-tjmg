import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { perfil } from "@/lib/papel";
import { getAvisos } from "@/lib/avisos";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import { AvisoItem, FormAviso, type AvisoView } from "@/components/Avisos";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Enviar aviso" };

export default async function Avisos() {
  const u = await requireUser();
  const [eu, todos] = await Promise.all([perfil(u), seguro(getAvisos())]);
  const meu = u.email.toLowerCase();
  const meus = (todos || []).filter((a) => a.email && a.email === meu).slice(0, 30);
  const view = ({ email: _e, ...a }: NonNullable<typeof todos>[number]): AvisoView => a;

  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Avisos" a="Avisos" b="do gabinete e da equipe." />
        <p className="sub">
          {eu.publicaDireto
            ? "Seus avisos aparecem no painel da página inicial assim que você publica. O juiz pode editar ou retirar qualquer aviso."
            : "O aviso vai para o juiz validar. Depois de publicado, aparece no painel da página inicial."}{" "}
          Com data de saída, o aviso some do painel sozinho.
        </p>
      </div>
      <FormAviso publicaDireto={eu.publicaDireto} />

      <section aria-labelledby="meus">
        <h2 id="meus" className="sec">Seus avisos</h2>
        {!todos && <Vazio tom="erro">Não foi possível ler os avisos agora.</Vazio>}
        {todos && meus.length === 0 && <Vazio>Você ainda não enviou avisos pelo portal.</Vazio>}
        {meus.map((a) => (
          <AvisoItem
            key={a.id}
            a={view(a)}
            magistrado={eu.magistrado}
            podeEditar={a.situacao === "pendente" || (eu.publicaDireto && a.situacao === "publicado")}
            podeTirar={eu.publicaDireto}
            publicaDireto={eu.publicaDireto}
          />
        ))}
      </section>
      <p><Link href="/" className="mais-link">Voltar ao início</Link></p>
    </main>
  );
}
