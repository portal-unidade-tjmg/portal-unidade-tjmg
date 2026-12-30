"use client";
import { useState } from "react";

/** Barras pequenas de um quadro da página Números: passar o mouse (ou o foco) mostra o rótulo e o valor de cada barra. */
export function BarrasMes({ rotulos, valores, legenda, unidade, destaque = -1 }: { rotulos: string[]; valores: number[]; legenda: string; unidade: string; destaque?: number }) {
  const [i, setI] = useState<number | null>(null);
  const max = Math.max(...valores, 1);
  return (
    <div className="ng-bm">
      <div className="ng-barras" role="group" aria-label={legenda} onPointerLeave={() => setI(null)}>
        {valores.map((v, k) => (
          <button key={k} type="button" className={v ? (k === destaque ? "h" : undefined) : "z"} style={{ height: `${Math.max(3, (v / max) * 100)}%` }}
            aria-label={`${rotulos[k]}: ${v.toLocaleString("pt-BR")} ${unidade}`} onPointerEnter={() => setI(k)} onFocus={() => setI(k)} onBlur={() => setI(null)} />
        ))}
      </div>
      <div className="ng-eixo">
        <span>{rotulos[0]}</span>
        <b aria-live="polite">{i === null ? legenda : `${rotulos[i]} · ${valores[i].toLocaleString("pt-BR")} ${unidade}`}</b>
        <span>{rotulos[rotulos.length - 1]}</span>
      </div>
    </div>
  );
}
