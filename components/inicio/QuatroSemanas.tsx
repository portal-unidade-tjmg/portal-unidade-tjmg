"use client";
import { useState } from "react";
import { Chip, type Situacao } from "@/components/Chips";

/** Próximas quatro semanas (prévia consolidada, 24/12/2026): toque no dia para ver as audiências e abrir o extrato. */
export type AudDia = { id: string; hora: string; tipo: string; proc: string; sit: Situacao | null };
export type DiaQS = { ymd: string; n: number; rotulo?: string; auds: AudDia[] };

const SEM = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const NOME = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const ddmm = (y: string) => `${y.slice(8, 10)}/${y.slice(5, 7)}`;

export function QuatroSemanas({ dias, hoje }: { dias: DiaQS[]; hoje: string }) {
  const [sel, setSel] = useState(dias.some((d) => d.ymd === hoje) ? hoje : dias[0]?.ymd);
  const k = dias.findIndex((d) => d.ymd === sel);
  const d = dias[k];
  return (
    <section className="nv-qs" aria-label="Próximas quatro semanas">
      <h2 className="nv-sec">Próximas quatro semanas <small>Toque no dia para ver as audiências</small></h2>
      <div className="nv-cal">
        {SEM.map((s) => <span key={s} className="nv-cal-cab">{s}</span>)}
        {dias.map((x) => (
          <button key={x.ymd} type="button" aria-pressed={x.ymd === sel} onClick={() => setSel(x.ymd)}
            className={`nv-cal-d${x.n >= 3 ? " cheio" : ""}${x.ymd === hoje ? " hoje" : ""}${x.ymd < hoje ? " passou" : ""}`}>
            <b>{Number(x.ymd.slice(8, 10))}</b>
            <span>{x.n ? `${x.n} aud.` : ""}</span>
            {x.rotulo && <em>{x.rotulo}</em>}
          </button>
        ))}
      </div>
      {d && (
        <>
          <h3 className="nv-sec" style={{ marginTop: 22 }}>{NOME[k % 7]}, {ddmm(d.ymd)} <small>{d.n} {d.n === 1 ? "audiência" : "audiências"}{d.rotulo ? ` · ${d.rotulo}` : ""}</small></h3>
          <div className="nv-grade dois">
            {d.auds.map((a) => (
              <div key={a.id} className="nv-cartao">
                <span className="lb">{a.hora}{a.proc ? ` · ${a.proc}` : ""}</span>
                <span className="nv-tt">{a.tipo}</span>
                {a.sit && <span><Chip situacao={a.sit} /></span>}
                {a.sit ? <a className="ln" href={`/extrato-audiencia/${encodeURIComponent(a.id)}`}>Abrir o extrato →</a> : <span className="ln" style={{ color: "var(--slate)" }}>{d.ymd < hoje ? "Já realizada" : "Sem preparo aberto"}</span>}
              </div>
            ))}
            {!d.auds.length && <div className="nv-cartao"><span className="txt">{d.rotulo ? d.rotulo : "Sem audiência neste dia."}</span></div>}
          </div>
        </>
      )}
    </section>
  );
}
