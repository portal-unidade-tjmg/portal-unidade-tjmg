"use client";

import { useState } from "react";

/**
 * Situação atual em cartões de indicador (16/12/2026): número grande, variação no período, gráfico pequeno e
 * máximo, mínimo e média. O período vale para todos os cartões, para que possam ser comparados entre si.
 */
export type MesInd = {
  mes: string; rot: string; casosNovos: number; julgados: number; baixados: number;
  pendentes: number; pendentesLiquidos: number; conclusosDecisao: number; conclusosJulgamento: number;
};
type Campo = Exclude<keyof MesInd, "mes" | "rot">;

/** estoque = posição no fim do mês (linha); fluxo = soma do período (barras). sentido: o que é melhora para a Vara. */
const INDICADORES: { campo?: Campo; rot: string; tipo: "estoque" | "fluxo" | "razao"; sentido: "menos" | "mais" | "neutro" }[] = [
  { campo: "pendentes", rot: "Acervo pendente", tipo: "estoque", sentido: "menos" },
  { campo: "pendentesLiquidos", rot: "Pendentes líquidos", tipo: "estoque", sentido: "menos" },
  { campo: "conclusosDecisao", rot: "Conclusos para decisão", tipo: "estoque", sentido: "menos" },
  { campo: "conclusosJulgamento", rot: "Conclusos para julgamento", tipo: "estoque", sentido: "menos" },
  { campo: "casosNovos", rot: "Casos novos", tipo: "fluxo", sentido: "neutro" },
  { campo: "julgados", rot: "Julgados", tipo: "fluxo", sentido: "mais" },
  { campo: "baixados", rot: "Baixados", tipo: "fluxo", sentido: "mais" },
  { rot: "Atendimento à demanda", tipo: "razao", sentido: "mais" },
];
const PERIODOS = [{ n: 6, rot: "6 meses" }, { n: 12, rot: "12 meses" }, { n: 0, rot: "Tudo" }];

const num = (v: number, casas = 0) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const soma = (l: MesInd[], c: Campo) => l.reduce((a, m) => a + m[c], 0);
const razao = (l: MesInd[]) => (soma(l, "casosNovos") ? (soma(l, "baixados") / soma(l, "casosNovos")) * 100 : 0);

const W = 280;
const H = 76;

function Cartao({ d, meses, n }: { d: (typeof INDICADORES)[number]; meses: MesInd[]; n: number }) {
  const [foco, setFoco] = useState<number | null>(null);
  const sel = n ? meses.slice(-n) : meses;
  const antes = n ? meses.slice(-2 * n, -n) : [];
  const ehRazao = d.tipo === "razao";
  const valor = (m: MesInd) => (d.campo ? m[d.campo] : razao([m]));
  const txt = (v: number) => (ehRazao ? `${num(v, 1)}%` : num(Math.round(v)));
  const vals = sel.map(valor);
  const total = d.tipo === "estoque" ? vals[vals.length - 1] : ehRazao ? razao(sel) : soma(sel, d.campo!);

  // Estoque compara com a posição de n meses atrás; fluxo, com o período anterior do mesmo tamanho (só se estiver completo).
  let base: number | null = null;
  let rotBase = "";
  if (d.tipo === "estoque") {
    const m = n ? meses[meses.length - 1 - n] : meses[0];
    if (m) { base = valor(m); rotBase = `desde ${m.rot}`; }
  } else if (n && antes.length === n) {
    base = ehRazao ? razao(antes) : soma(antes, d.campo!);
    rotBase = `ante os ${n} meses anteriores`;
  }
  const dif = base === null ? 0 : total - base;
  const pct = base ? Math.abs((dif / base) * 100) : 0;
  const tom = base === null || dif === 0 || d.sentido === "neutro" ? "neutra" : (d.sentido === "mais") === dif > 0 ? "boa" : "ruim";

  const min = Math.min(...vals), max = Math.max(...vals);
  const lo = d.tipo === "estoque" ? min - ((max - min) * 0.25 || 1) : 0;
  const hi = max + ((max - lo) * 0.08 || 1);
  const passo = W / sel.length;
  const x = (i: number) => passo * (i + 0.5);
  const y = (v: number) => 4 + (1 - (v - lo) / (hi - lo)) * (H - 6);
  const linha = vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const media = ehRazao ? total : vals.reduce((a, v) => a + v, 0) / vals.length;

  return (
    <div className="num-cartao ind">
      <span className="num-rot">{d.rot}</span>
      <span className="num-val tn">{txt(total)}</span>
      <span className={`var ${tom}`}>
        {base === null ? "sem período anterior completo para comparar"
          : dif === 0 ? `igual ${rotBase}`
          : `${dif > 0 ? "▲" : "▼"} ${ehRazao ? `${num(Math.abs(dif), 1)} pontos` : `${num(pct, 1)}%`} ${rotBase}`}
      </span>
      <svg
        viewBox={`0 0 ${W} ${H}`} className="ind-svg" role="img" tabIndex={0}
        aria-label={`${d.rot}, mês a mês: ${sel.map((m, i) => `${m.rot} ${txt(vals[i])}`).join("; ")}`}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setFoco(Math.max(0, Math.min(sel.length - 1, Math.floor(((e.clientX - r.left) / r.width) * sel.length)))); }}
        onPointerLeave={() => setFoco(null)}
        onBlur={() => setFoco(null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          setFoco((f) => Math.max(0, Math.min(sel.length - 1, (f ?? sel.length - 1) + (e.key === "ArrowLeft" ? -1 : 1))));
        }}
      >
        {d.tipo === "estoque" ? (
          <>
            <path d={linha} className="ind-linha" />
            <circle cx={x(foco ?? sel.length - 1)} cy={y(vals[foco ?? sel.length - 1])} r={4} className="ind-ponto" />
          </>
        ) : (
          vals.map((v, i) => <rect key={sel[i].mes} x={x(i) - passo * 0.34} width={passo * 0.68} y={y(v)} height={Math.max(1, H - y(v))} rx={2} className={`ind-barra${(foco ?? sel.length - 1) === i ? " ativa" : ""}`} />)
        )}
        {ehRazao && <line x1={0} x2={W} y1={y(100)} y2={y(100)} className="ind-meta" />}
      </svg>
      <span className="ind-pe tn">
        {foco !== null ? <b>{sel[foco].rot}: {txt(vals[foco])}</b> : <>máx. {txt(max)} · mín. {txt(min)} · {ehRazao ? "acima de 100% o acervo diminui" : `média ${txt(media)}`}</>}
      </span>
    </div>
  );
}

export function Indicadores({ meses }: { meses: MesInd[] }) {
  const [n, setN] = useState(12);
  const ult = meses[meses.length - 1];
  const ini = n ? meses[Math.max(0, meses.length - n)] : meses[0];
  return (
    <div className="ind-bloco">
      <div className="ind-topo">
        <span className="sub">De <b>{ini.rot}</b> a <b>{ult.rot}</b>. Passe o mouse (ou toque) no gráfico para ver cada mês.</span>
        <div className="ind-pil" role="group" aria-label="Período dos indicadores">
          {PERIODOS.filter((p) => p.n < meses.length).map((p) => <button key={p.n} type="button" aria-pressed={p.n === n} onClick={() => setN(p.n)}>{p.rot}</button>)}
        </div>
      </div>
      <div className="num-grade">{INDICADORES.map((d) => <Cartao key={d.rot} d={d} meses={meses} n={n} />)}</div>
    </div>
  );
}
