import Link from "next/link";
import { EncerrarEvento, PedirAcompanhar } from "./Eventos";
import { eventoAtivo, eventoNaFaixa, participaDoEvento, quandoEvento, type Evento } from "@/lib/eventos";
import { comServidor, type Providencia } from "@/lib/providencias";

/** Faixa dos grandes eventos, na mesa e em Providências: cada um abre a tela dele; quem gerencia encerra aqui mesmo. */
export function FaixaEventos({ eventos, provs, euNome, veTudo, gerenciaTudo, leitor = false, hoje }: { eventos: Evento[]; provs: Providencia[]; euNome: string; veTudo: boolean; gerenciaTudo: boolean; leitor?: boolean; hoje: string }) {
  const grandes = eventos.filter((e) => eventoNaFaixa(e, hoje) && (veTudo || participaDoEvento(e, euNome) || eventoAtivo(e, hoje))).sort((a, b) => (a.data || "9999").localeCompare(b.data || "9999"));
  if (!grandes.length) return null;
  return (
    <section className="ev-faixa" aria-label="Grandes eventos">
      {grandes.map((e) => {
        const dentro = veTudo || participaDoEvento(e, euNome);
        const doEv = provs.filter((p) => p.eventoId === e.id && p.situacao !== "cancelada");
        const faltam = doEv.filter(comServidor).length, feitas = doEv.length - faltam;
        const passou = Boolean(e.data && e.data < hoje);
        const miolo = (
          <>
            <b>{e.nome}</b>
            <span className={passou ? "passou" : ""}>{quandoEvento(e.data, hoje)}{dentro && doEv.length ? ` · ${feitas} de ${doEv.length} feitas` : ""}</span>
            {dentro && doEv.length > 0 && <i aria-hidden="true"><i style={{ width: `${Math.round((feitas / doEv.length) * 100)}%` }} /></i>}
          </>
        );
        return (
          <div key={e.id} className="ev-card">
            {dentro ? <Link href={`/eventos/${e.id}`}>{miolo}</Link> : <div>{miolo}</div>}
            {leitor ? null : !dentro ? <PedirAcompanhar id={e.id} nome={e.nome} /> : (gerenciaTudo || e.criadoPor === euNome) && <EncerrarEvento id={e.id} nome={e.nome} faltam={faltam} destaque={passou} />}
          </div>
        );
      })}
    </section>
  );
}
