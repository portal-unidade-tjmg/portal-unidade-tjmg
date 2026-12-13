"use client";

import { useMemo, useRef, useState } from "react";

/**
 * Números na mesa do juiz (aprovado em 13/12/2026, desenho Indicator Chart): uma linha por vez,
 * com a métrica e o período escolhidos em seletores de pílula; o mouse (ou as setas do teclado)
 * mostra o mês e o valor. Dados do painel do TJMG já coletados pelo portal.
 */
export type MesGrafico = { mes: string; rot: string; pendentes: number; conclusos: number; baixados: number; casosNovos: number };

const METRICAS = [
  { id: "pendentes", rot: "Acervo", desc: "processos pendentes no fim do mês", menosMelhor: true },
  { id: "conclusos", rot: "Conclusos", desc: "conclusos para decisão e julgamento", menosMelhor: true },
  { id: "baixados", rot: "Baixados", desc: "processos baixados no mês", menosMelhor: false },
  { id: "casosNovos", rot: "Casos novos", desc: "entradas no mês", menosMelhor: true },
] as const;
type MetricaId = (typeof METRICAS)[number]["id"];
const PERIODOS = [{ n: 6, rot: "6 meses" }, { n: 12, rot: "12 meses" }, { n: 0, rot: "Tudo" }];

const W = 720;
const H = 260;
const M = { t: 18, r: 18, b: 30, l: 52 };
const fmt = (n: number) => n.toLocaleString("pt-BR");

/** Curva suave que não passa dos pontos (monotone cubic). */
function caminho(pts: [number, number][]) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : "";
  const n = pts.length;
  const d: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  let s = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = pts[i + 1][0] - pts[i][0];
    s += ` C${(pts[i][0] + h / 3).toFixed(1)},${(pts[i][1] + (m[i] * h) / 3).toFixed(1)} ${(pts[i + 1][0] - h / 3).toFixed(1)},${(pts[i + 1][1] - (m[i + 1] * h) / 3).toFixed(1)} ${pts[i + 1][0].toFixed(1)},${pts[i + 1][1].toFixed(1)}`;
  }
  return s;
}

export function GraficoMesa({ meses }: { meses: MesGrafico[] }) {
  const [met, setMet] = useState<MetricaId>("pendentes");
  const [per, setPer] = useState(12);
  const [foco, setFoco] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const dados = useMemo(() => (per ? meses.slice(-per) : meses), [meses, per]);
  const vals = dados.map((d) => d[met]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const folga = (max - min) * 0.15 || 1;
  const lo = Math.max(0, min - folga);
  const hi = max + folga;
  const x = (i: number) => M.l + (dados.length === 1 ? (W - M.l - M.r) / 2 : (i * (W - M.l - M.r)) / (dados.length - 1));
  const y = (v: number) => M.t + (1 - (v - lo) / (hi - lo)) * (H - M.t - M.b);
  const pts: [number, number][] = vals.map((v, i) => [x(i), y(v)]);
  const linha = caminho(pts);
  const area = pts.length ? `${linha} L${x(pts.length - 1)},${H - M.b} L${x(0)},${H - M.b} Z` : "";
  const ticks = [0, 1, 2, 3].map((k) => lo + ((hi - lo) * k) / 3);
  const m = METRICAS.find((q) => q.id === met)!;
  const i = foco ?? dados.length - 1;
  const ult = vals[vals.length - 1];
  const pri = vals[0];
  const varia = pri ? ((ult - pri) / pri) * 100 : 0;
  const bom = m.menosMelhor ? varia <= 0 : varia >= 0;

  if (!meses.length) return <p className="sub">Os números do TJMG ainda não foram carregados.</p>;

  const moveMouse = (e: React.PointerEvent) => {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    let melhor = 0;
    dados.forEach((_, k) => { if (Math.abs(x(k) - px) < Math.abs(x(melhor) - px)) melhor = k; });
    setFoco(melhor);
  };

  return (
    <div className="gm">
      <div className="gm-topo">
        <div>
          <span className="gm-rot">{m.rot} · {dados[i]?.rot}</span>
          <b className="gm-val tn">{fmt(vals[i] ?? 0)}</b>
          <span className={`gm-var ${bom ? "bom" : "ruim"}`}>
            {varia >= 0 ? "+" : ""}{varia.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% no período
          </span>
          <span className="gm-desc">{m.desc}</span>
        </div>
        <div className="gm-sel">
          <div className="gm-pil" role="group" aria-label="Métrica">
            {METRICAS.map((q) => <button key={q.id} type="button" aria-pressed={q.id === met} onClick={() => { setMet(q.id); setFoco(null); }}>{q.rot}</button>)}
          </div>
          <div className="gm-pil" role="group" aria-label="Período">
            {PERIODOS.map((p) => <button key={p.n} type="button" aria-pressed={p.n === per} onClick={() => { setPer(p.n); setFoco(null); }}>{p.rot}</button>)}
          </div>
        </div>
      </div>
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        className="gm-svg"
        role="img"
        aria-label={`${m.rot}: ${dados.map((d, k) => `${d.rot} ${fmt(vals[k])}`).join("; ")}`}
        tabIndex={0}
        onPointerMove={moveMouse}
        onPointerLeave={() => setFoco(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") { e.preventDefault(); setFoco(Math.max(0, i - 1)); }
          if (e.key === "ArrowRight") { e.preventDefault(); setFoco(Math.min(dados.length - 1, i + 1)); }
        }}
      >
        <defs>
          <linearGradient id="gm-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#B4532A" stopOpacity=".22" />
            <stop offset="1" stopColor="#B4532A" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} className="gm-grade" />
            <text x={M.l - 8} y={y(t) + 4} textAnchor="end" className="gm-eixo">{fmt(Math.round(t))}</text>
          </g>
        ))}
        {dados.map((d, k) => (dados.length <= 12 || k % 2 === 0) && (
          <text key={d.mes} x={x(k)} y={H - 8} textAnchor="middle" className="gm-eixo">{d.rot}</text>
        ))}
        <path d={area} fill="url(#gm-g)" key={`a-${met}-${per}`} className="gm-area" />
        <path d={linha} className="gm-linha" key={`l-${met}-${per}`} pathLength={1} />
        <line x1={x(i)} x2={x(i)} y1={M.t} y2={H - M.b} className="gm-mira" />
        <circle cx={x(i)} cy={y(vals[i] ?? 0)} r={5.5} className="gm-ponto" />
      </svg>
    </div>
  );
}
