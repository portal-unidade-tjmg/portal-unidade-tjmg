import type { Metadata } from "next";
import { requireUser } from "@/lib/user";
import { perfil } from "@/lib/papel";
import { getFotos } from "@/lib/fotos";
import { seguro } from "@/lib/seguro";
import { EnviarFoto, DecisaoFoto } from "@/components/Fotos";
import { Vazio } from "@/components/Vazio";
import { getUnidade } from "@/lib/unidade";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Fotos da comarca" };
export const dynamic = "force-dynamic";


export default async function Fotos() {
  const user = await requireUser();
  const [eu, fotos, u] = await Promise.all([perfil(user), seguro(getFotos()), getUnidade()]);
  const publicadas = (fotos || []).filter((f) => f.situacao === "publicada");
  const minhas = (fotos || []).filter((f) => f.email.toLowerCase() === user.email.toLowerCase() && f.situacao === "pendente");
  return (
    <main className="pagina">
      <div className="cabeca">
        <div>
          <TituloPagina etq="Fotos" a="Fotos" b="da comarca." />
          <p className="sub">As fotos aparecem no quadro da página inicial. Envie fotos do fórum, da cidade e de momentos da equipe.</p>
        </div>
        {eu.magistrado && u.pastaFotos && <a href={u.pastaFotos} target="_blank" rel="noreferrer" className="btn btn-linha">Abrir a pasta no Drive</a>}
      </div>

      <section aria-labelledby="enviar">
        <h2 id="enviar" className="sec">Enviar foto</h2>
        <EnviarFoto publicaDireto={eu.publicaDireto} />
      </section>

      {minhas.length > 0 && (
        <section aria-labelledby="aguardando">
          <h2 id="aguardando" className="sec">Suas fotos aguardando aprovação</h2>
          <div className="foto-grade">
            {minhas.map((f) => (
              <figure key={f.id}><img src={f.url} alt={f.legenda || "Foto enviada"} loading="lazy" /><figcaption>{f.legenda || "Sem legenda"}</figcaption></figure>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="quadro">
        <h2 id="quadro" className="sec">No quadro agora ({publicadas.length})</h2>
        {!fotos && <Vazio tom="erro">Não foi possível ler as fotos agora.</Vazio>}
        {fotos && publicadas.length === 0 && <Vazio>Nenhuma foto no quadro ainda. Envie a primeira.</Vazio>}
        <div className="foto-grade">
          {publicadas.map((f) => (
            <figure key={f.id}>
              <img src={f.url} alt={f.legenda || "Foto da comarca"} loading="lazy" />
              <figcaption>
                {f.legenda || <span className="muted">Sem legenda</span>}
                {f.por && <span className="muted"> · {f.por.split(" ")[0]}</span>}
              </figcaption>
              {(eu.magistrado || eu.publicaDireto) && !f.id.startsWith("d-") && <DecisaoFoto id={f.id} pendente={false} />}
              {eu.magistrado && f.id.startsWith("d-") && <p className="muted foto-nota">Colocada direto na pasta do Drive. Para tirar, apague-a de lá.</p>}
            </figure>
          ))}
        </div>
      </section>
    </main>
  );
}
