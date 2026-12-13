import Link from "next/link";
import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import { getPauta } from "@/lib/dados";
import { addDays, longDate, startOfDay, ymd } from "@/lib/datas";
import { AgendaDia, Legenda } from "@/components/LinhaDoTempo";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Pauta" };

export default async function Pauta() {
  await requireUser();
  const hoje = ymd();
  const pauta = await seguro(getPauta(hoje, 14));
  const dias = (pauta?.dias || []).filter((d) => {
    const wd = startOfDay(d.ymd).getUTCDay();
    return d.audiencias.length || d.rotulos.length || (wd !== 0 && wd !== 6);
  });
  return (
    <main className="pagina">
      <div className="cabeca">
        <div>
        <TituloPagina etq="Pauta" a="Audiências" b="das próximas duas semanas." />
        <p className="sub">
          Audiências da agenda do gabinete, de hoje até {longDate(addDays(hoje, 13)).toLowerCase()}. Alterações feitas na agenda aparecem aqui em até 20 minutos.
        </p>
        </div>
        <Link href="/pauta/preparo" className="btn btn-principal">Conferir o preparo das audiências</Link>
      </div>
      {pauta && <Legenda tipos={[...new Set(dias.flatMap((d) => d.audiencias.map((a) => a.tipo)))]} />}
      {!pauta && <Vazio tom="erro">Não foi possível ler a agenda agora. Tente de novo em alguns minutos.</Vazio>}
      <section aria-label="Dias">
        {dias.map((d) => (
          <div key={d.ymd} className={`dia ${d.ymd === hoje ? "hoje" : ""}`}>
            <div className="dia-nome">
              {longDate(d.ymd).split(",")[0]}
              <small className="tn">{longDate(d.ymd).split(", ")[1]}
                {d.ymd === hoje && <span className="aniv-tag">hoje</span>}</small>
            </div>
            <div>
              {d.rotulos.length > 0 && (
                <div className="tl-rotulos">
                  {d.rotulos.map((r) => (
                    <span className="etq" key={r}>{r}</span>
                  ))}
                </div>
              )}
              {d.audiencias.length === 0 ? (
                <div className="dia-livre">Sem audiências</div>
              ) : (
                <AgendaDia dia={d} destacarProxima={d.ymd === hoje} />
              )}
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
