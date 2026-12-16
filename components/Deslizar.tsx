"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Botão de deslizar (aprovado em 13/12/2026; desenho Cristal, 50 px), comum a "assinado" e "conferida".
 * Arrastar o círculo até o fim confirma; soltar antes volta com mola. Com o teclado, Enter ou espaço no
 * círculo confirmam (o gesto de propósito é o próprio aperto).
 */
const ALT = 50;
const PAD = 5;
const POLE = ALT - PAD * 2;

export function Deslizar({ texto, rotulo, enviando, erro, confirmar }: { texto: string; rotulo: string; enviando: boolean; erro?: string; confirmar: () => void }) {
  const trilho = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [arrasta, setArrasta] = useState(false);
  const ini = useRef<{ px: number; x0: number } | null>(null);
  const max = () => Math.max(0, (trilho.current?.clientWidth || 200) - POLE - PAD * 2);

  // voltou erro: o círculo volta ao começo
  useEffect(() => { if (erro && !enviando) setX(0); }, [erro, enviando]);

  const m = max();
  const prog = m ? x / m : 0;
  return (
    <span className="assin-acao">
      <div
        className={`desliza${arrasta ? " arrasta" : ""}${enviando ? " envia" : ""}`}
        ref={trilho}
        style={{ ["--p" as string]: prog.toFixed(3) }}
      >
        <span className="desliza-txt" aria-hidden="true">{enviando ? "Marcando…" : `Deslize: ${texto}`}</span>
        <button
          type="button"
          className="desliza-bola"
          style={{ transform: `translateX(${x}px)` }}
          aria-label={rotulo}
          disabled={enviando}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ini.current = { px: e.clientX, x0: x }; setArrasta(true); }}
          onPointerMove={(e) => { if (!ini.current) return; setX(Math.min(m, Math.max(0, ini.current.x0 + e.clientX - ini.current.px))); }}
          onPointerUp={() => {
            if (!ini.current) return;
            ini.current = null;
            setArrasta(false);
            if (m && x >= m * 0.9) { setX(m); confirmar(); } else setX(0);
          }}
          onPointerCancel={() => { ini.current = null; setArrasta(false); setX(0); }}
          onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); setX(m); confirmar(); } }}
        >
          →
        </button>
      </div>
      {erro && !enviando && <span className="erro" role="alert">{erro}</span>}
    </span>
  );
}
