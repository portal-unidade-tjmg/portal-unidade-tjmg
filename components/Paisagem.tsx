/** Linha simples dentro de uma aba: título, detalhe e o dado da direita. */
export function LinhaAba({ t, d, v, forte }: { t: React.ReactNode; d?: React.ReactNode; v?: React.ReactNode; forte?: boolean }) {
  return <div className="ap-l"><span><b>{t}</b>{d && <small>{d}</small>}</span>{v !== undefined && <b className={`tn${forte ? " forte" : ""}`}>{v}</b>}</div>;
}
export const PeAba = ({ children }: { children: React.ReactNode }) => <p className="ap-pe">{children}</p>;
