/**
 * Título de página do visual Red Hat (13/12/2026): etiqueta pequena em caixa alta,
 * título em duas linhas (a segunda apagada), que sobem linha a linha ao abrir.
 */
export function TituloPagina({ etq, a, b, id }: { etq: string; a: string; b?: string; id?: string }) {
  return (
    <>
      <span className="etq-pg">{etq}</span>
      <h1 className="titulo-sm tp" id={id}>
        <span><span>{a}</span></span>
        {b ? <> <span><span>{b}</span></span></> : null}
      </h1>
    </>
  );
}
