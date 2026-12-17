/**
 * Leva a uma aba (components/AbasPaisagem) de qualquer lugar. Já na própria página, `router.push` só troca o endereço,
 * sem "hashchange", e nada se abria (17/12/2026): aqui se avisa a página e se leem os dados de novo.
 */
export function abrirAba(router: { push: (u: string) => void; refresh: () => void }, rota: string, aba: string) {
  if (location.pathname + location.search !== rota) return router.push(`${rota}#${aba}`);
  history.replaceState(history.state, "", `#${aba}`);
  window.dispatchEvent(new CustomEvent("abrir-aba", { detail: aba }));
  router.refresh();
}
