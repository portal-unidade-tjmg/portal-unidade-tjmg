/** Cabeçalho das páginas em abas: título numa linha, uma frase e a ação da página. */
export function CabPagina({ titulo, sub, children }: { titulo: string; sub: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="cab-pg">
      <div><h1>{titulo}</h1><p className="sub">{sub}</p></div>
      {children}
    </div>
  );
}

/** Linha simples dentro de uma aba: título, detalhe e o dado da direita. */
export function LinhaAba({ t, d, v, forte }: { t: React.ReactNode; d?: React.ReactNode; v?: React.ReactNode; forte?: boolean }) {
  return <div className="ap-l"><span><b>{t}</b>{d && <small>{d}</small>}</span>{v !== undefined && <b className={`tn${forte ? " forte" : ""}`}>{v}</b>}</div>;
}
export const PeAba = ({ children }: { children: React.ReactNode }) => <p className="ap-pe">{children}</p>;
