"use client";

import { useEffect, useRef } from "react";

/**
 * Início em camadas (aprovado em 13/12/2026): cada seção (.cam) fica presa quando o pé dela
 * chega ao pé da tela; depois de uma folga (.folga, ~1/3 da tela) a seguinte sobe por cima,
 * e a coberta escurece e sobe devagar. No fim, a última sobe e revela o rodapé (.rh-fim),
 * que fica fixo por baixo. Também faz as entradas por marco (uma vez): títulos linha a linha,
 * blocos saindo do desfoque em cascata, número da seção se desenhando.
 * Sem movimento (prefers-reduced-motion): tudo no lugar, sem véu nem deslocamento.
 */
export function Camadas({ children }: { children: React.ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cams = Array.from(el.querySelectorAll<HTMLElement>(":scope > .cam"));
    const fim = document.querySelector<HTMLElement>(".rh-fim");
    const doc = document.documentElement;
    // Celular (14/12/2026): a barra do navegador aparece e some ao rolar e muda a altura da janela;
    // recalcular as folhas a cada mudança fazia a tela "tremer" na troca de folha. No toque, usa a
    // altura estável do documento e não move as folhas por script durante a rolagem (só o véu).
    const toque = window.matchMedia("(pointer: coarse)").matches;
    const altura = () => (toque ? doc.clientHeight : window.innerHeight);
    let largura = window.innerWidth;

    const lay = () => {
      const vh = altura();
      // Com o menu no topo (computador), o cabeçalho rola até sobrar só o menu, preso em cima;
      // o topo escuro fica logo abaixo dele. No celular (menu no botão), nada fica preso.
      const topo = document.querySelector<HTMLElement>(".topo");
      const topoIn = topo?.querySelector<HTMLElement>(".topo-in");
      const nav = topo?.querySelector<HTMLElement>(".nav");
      const gruda = Boolean(topo && topoIn && nav && nav.offsetHeight > 0);
      doc.classList.toggle("rh-gruda", gruda);
      const navH = gruda ? topo!.offsetHeight - topoIn!.offsetHeight : 0;
      if (gruda) doc.style.setProperty("--rh-topo-in", `${topoIn!.offsetHeight}px`);
      const hero = cams[0];
      const acima = Math.max(0, el.getBoundingClientRect().top + window.scrollY);
      if (hero) {
        hero.style.minHeight = `${Math.max(560, vh - navH)}px`;
        // o que fica abaixo da primeira tela no começo: sobe as pílulas para dentro dela
        hero.style.setProperty("--rh-sobra", `${Math.max(0, acima - navH)}px`);
      }
      cams.forEach((c, i) => {
        c.style.zIndex = String(i + 1);
        // a primeira folha mais alta que a tela (celular com as janelas) rola até o pé aparecer, como as demais
        c.style.setProperty("--top", `${i === 0 ? Math.min(navH, vh - c.offsetHeight) : vh - c.offsetHeight}px`);
      });
      if (fim) el.style.marginBottom = `${fim.offsetHeight}px`;
      rola();
    };

    const rola = () => {
      const vh = altura();
      cams.forEach((c, i) => {
        const nx = cams[i + 1];
        let p: number;
        if (nx) p = Math.min(1, Math.max(0, (vh - nx.getBoundingClientRect().top) / vh));
        else {
          const fh = fim?.offsetHeight || 0;
          p = fh ? Math.min(1, Math.max(0, (window.scrollY + vh - (doc.scrollHeight - fh)) / fh)) : 0;
          if (p > 0.25) fim?.classList.add("in");
        }
        if (reduz) p = 0;
        const max = i === 0 ? 0.6 : c.classList.contains("esc") ? 0.5 : 0.26;
        c.style.setProperty("--vu", (p * max).toFixed(3));
        if (toque) return;
        c.style.setProperty("--sy", `${(nx ? -p * (i === 0 ? 7.5 : 5) * vh / 100 : 0).toFixed(1)}px`);
        const md = c.querySelector<HTMLElement>(".rh-md");
        if (md && !reduz) md.style.setProperty("--md", `${((c.getBoundingClientRect().top / vh) * -40).toFixed(1)}px`);
      });
    };

    let tk = 0;
    const onScroll = () => { if (!tk) tk = requestAnimationFrame(() => { tk = 0; rola(); }); };
    window.addEventListener("scroll", onScroll, { passive: true });
    // no celular, só a mudança de largura (girar a tela) refaz o desenho; a barra do navegador não
    const onResize = () => {
      if (toque && window.innerWidth === largura) return;
      largura = window.innerWidth;
      lay();
    };
    let tl = 0;
    const layDepois = () => { if (!tl) tl = requestAnimationFrame(() => { tl = 0; lay(); }); };
    window.addEventListener("resize", onResize);
    const ro = new ResizeObserver(layDepois);
    ro.observe(el);
    document.fonts?.ready.then(lay);
    lay();

    // entradas por marco
    let io: IntersectionObserver | undefined;
    if (!reduz && "IntersectionObserver" in window) {
      doc.classList.add("rh-anima");
      const alvos: HTMLElement[] = Array.from(el.querySelectorAll<HTMLElement>(".rh-bl-h"));
      el.querySelectorAll<HTMLElement>(".cam.rh-bl").forEach((bl) => {
        bl.querySelectorAll<HTMLElement>(".rh-rv").forEach((c, k) => {
          c.style.setProperty("--d", `${(k % 3) * 0.12}s`);
          c.querySelectorAll<HTMLElement>("li, tr").forEach((it, j) => it.style.setProperty("--k", String(Math.min(j, 14))));
          alvos.push(c);
        });
      });
      io = new IntersectionObserver(
        (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io?.unobserve(e.target); } }),
        { rootMargin: "0px 0px -10% 0px" },
      );
      alvos.forEach((a) => (a.getBoundingClientRect().bottom < 0 ? a.classList.add("in") : io!.observe(a)));
    }

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      ro.disconnect();
      io?.disconnect();
      doc.classList.remove("rh-anima", "rh-gruda");
    };
  }, []);

  return <div className="camadas" ref={raiz}>{children}</div>;
}
