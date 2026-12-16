"use client";

import { useEffect, useState } from "react";

/** Mostra um recado curto no pé da tela. Serve para confirmar o que saiu da lista ao ser gravado. */
export const recado = (texto: string) => window.dispatchEvent(new CustomEvent("recado", { detail: texto }));

export function Recado() {
  const [r, setR] = useState<{ texto: string; n: number } | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const ouvir = (e: Event) => {
      clearTimeout(t);
      setR((a) => ({ texto: (e as CustomEvent<string>).detail, n: (a?.n || 0) + 1 }));
      t = setTimeout(() => setR(null), 6000);
    };
    window.addEventListener("recado", ouvir);
    return () => { clearTimeout(t); window.removeEventListener("recado", ouvir); };
  }, []);
  return (
    <div className="recado-lugar" role="status" aria-live="polite">
      {r && (
        <div className="recado" key={r.n}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M7 12.5l3.4 3.4L17 9" pathLength={1} /></svg>
          {r.texto}
        </div>
      )}
    </div>
  );
}
