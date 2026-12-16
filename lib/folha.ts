/**
 * Folhas do Início e da advocacia (16/12/2026): quando o conteúdo encolhe, a rolagem fica além do pé da folha e a
 * seguinte sobe por cima. `peDaFolha` diz até onde dá para rolar sem cobrir; `descobrirFolha` volta para lá, se preciso.
 */
export function peDaFolha(el: Element | null) {
  const cam = el?.closest<HTMLElement>(".cam");
  const folga = cam?.nextElementSibling as HTMLElement | null | undefined;
  if (!cam || !folga?.classList.contains("folga")) return null;
  const fim = folga.getBoundingClientRect().top + scrollY; // a folga não gruda: marca o pé da folha no documento
  return { cam, inicio: fim - cam.offsetHeight, pe: fim - innerHeight, limite: fim - innerHeight + folga.offsetHeight };
}

export function descobrirFolha(el: Element | null) {
  requestAnimationFrame(() => {
    const f = peDaFolha(el);
    if (f && scrollY > f.limite) scrollTo({ top: Math.max(f.pe, f.inicio), behavior: "instant" });
  });
}
