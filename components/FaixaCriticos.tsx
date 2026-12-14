"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Faixa "Críticos agora": uma linha com o resumo; o detalhe fica no Raio-X (onde a faixa não aparece).
 *  No Início, o resumo vai para a janela de vidro da primeira folha (HeroInicio), e a faixa some. */
export function FaixaCriticos({ criticas, serias, corte }: { criticas: number; serias: number; corte: string }) {
  const path = usePathname();
  if (path === "/" || path.startsWith("/raio-x") || criticas + serias === 0) return null;
  return (
    <div className="faixa-crit" role="region" aria-label="Críticos agora">
      <Link href="/raio-x" className="fc-linha">
        <span className={`fc-ponto ${criticas ? "critico" : "serio"}`} aria-hidden="true" />
        <b className="fc-tit">Críticos agora</b>
        {criticas > 0 && <span className="fc-n critico">{criticas} {criticas === 1 ? "crítica" : "críticas"}</span>}
        {serias > 0 && <span className="fc-n serio">{serias} {serias === 1 ? "séria" : "sérias"}</span>}
        <span className="fc-ref">Raio-X de {corte}</span>
        <span className="fc-ir">Ver no Raio-X →</span>
      </Link>
    </div>
  );
}
