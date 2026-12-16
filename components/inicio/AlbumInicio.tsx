"use client";
import { useEffect, useRef, useState } from "react";
import type { FotoView } from "@/components/Fotos";

const menor = (url: string) => url.replace(/=w\d+$/, "=w320");

/** Fotos da comarca no Início (16/12/2026): a foto aparece inteira, sobre ela mesma desfocada; miniaturas, deslizar com o dedo e tela cheia. */
export function AlbumInicio({ fotos }: { fotos: FotoView[] }) {
  const [i, setI] = useState(0);
  const [parada, setParada] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const x0 = useRef<number | null>(null);
  const arrastou = useRef(false);
  const tiras = useRef<HTMLDivElement>(null);
  const n = fotos.length;

  // Troca sozinha até a primeira interação.
  useEffect(() => {
    if (n < 2 || parada || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 6000);
    return () => clearInterval(t);
  }, [n, parada]);
  useEffect(() => {
    const t = tiras.current, b = t?.children[i] as HTMLElement | undefined;
    if (t && b) t.scrollTo({ left: b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
  }, [i]);

  const f = fotos[Math.min(i, n - 1)];
  const ir = (d: number) => { setParada(true); setI((x) => (x + d + n) % n); };
  const teclas = (e: React.KeyboardEvent) => { if (e.key === "ArrowRight") ir(1); else if (e.key === "ArrowLeft") ir(-1); };
  const dedo = {
    onPointerDown: (e: React.PointerEvent) => { x0.current = e.clientX; arrastou.current = false; },
    onPointerUp: (e: React.PointerEvent) => { const d = x0.current === null ? 0 : e.clientX - x0.current; x0.current = null; if (n > 1 && Math.abs(d) > 45) { arrastou.current = true; ir(d < 0 ? 1 : -1); } },
    onPointerCancel: () => { x0.current = null; },
  };
  const setas = n > 1 && <>
    <button type="button" className="alb-s esq" aria-label="Foto anterior" onClick={() => ir(-1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 5l-5 5 5 5" /></svg></button>
    <button type="button" className="alb-s dir" aria-label="Próxima foto" onClick={() => ir(1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 5l5 5-5 5" /></svg></button>
  </>;
  return (
    <div className="alb" onKeyDown={teclas}>
      <div className="alb-q" {...dedo}>
        <img className="alb-f" src={menor(f.url)} alt="" aria-hidden="true" draggable={false} />
        <button type="button" className="alb-g" aria-label={`Ampliar: ${f.legenda || "foto da comarca"}`} onClick={() => { if (arrastou.current) return; setParada(true); dlg.current?.showModal(); }}>
          <img key={f.id} src={f.url} alt={f.legenda || "Foto da comarca"} draggable={false} />
        </button>
        {setas}
      </div>
      <div className="alb-pe">
        <p><b>{f.legenda || "Foto da comarca"}</b>{f.por && <span>Foto: {f.por.split(" ")[0]}</span>}</p>
        {n > 1 && <span className="tn">{i + 1} de {n}</span>}
      </div>
      {n > 1 && (
        <div className="alb-t" ref={tiras}>
          {fotos.map((x, j) => <button type="button" key={x.id} aria-label={`Foto ${j + 1}${x.legenda ? `: ${x.legenda}` : ""}`} aria-current={j === i} onClick={() => { setParada(true); setI(j); }}><img src={menor(x.url)} alt="" loading="lazy" draggable={false} /></button>)}
        </div>
      )}
      <dialog ref={dlg} className="alb-d" aria-label="Foto ampliada" onClick={(e) => { if (e.target === e.currentTarget) dlg.current?.close(); }}>
        <div {...dedo}><img src={f.url} alt={f.legenda || "Foto da comarca"} draggable={false} /></div>
        {setas}
        {f.legenda && <p>{f.legenda}</p>}
        <button type="button" className="alb-x" onClick={() => dlg.current?.close()}>Fechar</button>
      </dialog>
    </div>
  );
}
