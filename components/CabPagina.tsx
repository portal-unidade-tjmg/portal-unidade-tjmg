import { AvisoLeitura } from "./AvisoLeitura";

/** Cabeçalho das páginas em abas: título numa linha, uma frase e a ação da página. */
export function CabPagina({ titulo, sub, children }: { titulo: string; sub: React.ReactNode; children?: React.ReactNode }) {
  return (
    <>
      <div className="cab-pg">
        <div><h1>{titulo}</h1><p className="sub">{sub}</p></div>
        {children}
      </div>
      <AvisoLeitura />
    </>
  );
}
