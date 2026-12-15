"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { marcarAssinado, type EstadoAssin } from "@/app/(portal)/magistrado/acao";

/**
 * Botão de deslizar para marcar um pedido como assinado (aprovado em 13/12/2026; desenho Cristal,
 * 50 px). Arrastar o círculo até o fim confirma; soltar antes volta com mola. Com o teclado,
 * Enter ou espaço no círculo confirmam (o gesto de propósito é o próprio aperto).
 */
const ALT = 50;
const PAD = 5;
const POLE = ALT - PAD * 2;

export function DeslizarAssinado({ recebido, processo, ato }: { recebido: string; processo: string; ato: string }) {
  const [estado, acao, enviando] = useActionState<EstadoAssin, FormData>(marcarAssinado, {});
  const trilho = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [arrasta, setArrasta] = useState(false);
  const ini = useRef<{ px: number; x0: number } | null>(null);
  const max = () => Math.max(0, (trilho.current?.clientWidth || 200) - POLE - PAD * 2);

  const envia = () => {
    const f = new FormData();
    f.set("recebido", recebido);
    f.set("processo", processo);
    f.set("ato", ato);
    startTransition(() => acao(f));
  };

  // voltou erro: o círculo volta ao começo
  useEffect(() => { if (estado.erro) setX(0); }, [estado.erro]);

  if (estado.ok) return <span className="assin-ok desliza-ok">✓ Assinado{estado.finalizou ? " · providência finalizada" : ""}</span>;
  const m = max();
  const prog = m ? x / m : 0;
  return (
    <span className="assin-acao">
      <div
        className={`desliza${arrasta ? " arrasta" : ""}${enviando ? " envia" : ""}`}
        ref={trilho}
        style={{ ["--p" as string]: prog.toFixed(3) }}
      >
        <span className="desliza-txt" aria-hidden="true">{enviando ? "Marcando…" : "Deslize: assinado"}</span>
        <button
          type="button"
          className="desliza-bola"
          style={{ transform: `translateX(${x}px)` }}
          aria-label={`Marcar como assinado: ${ato}, processo ${processo}`}
          disabled={enviando}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ini.current = { px: e.clientX, x0: x }; setArrasta(true); }}
          onPointerMove={(e) => { if (!ini.current) return; setX(Math.min(m, Math.max(0, ini.current.x0 + e.clientX - ini.current.px))); }}
          onPointerUp={() => {
            if (!ini.current) return;
            ini.current = null;
            setArrasta(false);
            if (x >= m * 0.9) { setX(m); envia(); } else setX(0);
          }}
          onPointerCancel={() => { ini.current = null; setArrasta(false); setX(0); }}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setX(m); envia(); } }}
        >
          →
        </button>
      </div>
      {estado.erro && <span className="erro" role="alert">{estado.erro}</span>}
    </span>
  );
}
