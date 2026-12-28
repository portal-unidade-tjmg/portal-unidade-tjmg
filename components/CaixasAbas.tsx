"use client";

import Caixa from "@/components/Caixa";
import type { AbaPaisagem } from "@/components/AbasPaisagem";

/**
 * As mesmas abas de AbasPaisagem, uma embaixo da outra em caixas semiabertas e recolhíveis (27/12/2026).
 * `abertas`: ids que nascem semiabertas; as demais nascem recolhidas, só com título e resumo.
 */
export function CaixasAbas({ abas, abertas, prefixo, altura = 380 }: { abas: (AbaPaisagem & { faltou?: boolean })[]; abertas: string[]; prefixo: string; altura?: number }) {
  return (
    <div className="cx-pilha">
      {abas.map((x) => {
        const vazia = !!x.faltou || (!x.n && x.valor === undefined && !x.sempre);
        const conta = typeof x.n === "number" && !x.faltou ? `${x.n} · ` : "";
        const resumo = x.faltou ? "Não foi possível ler agora. Tente de novo em um minuto." : `${conta}${x.resumo}`;
        return (
          <Caixa key={x.id} id={x.id} tambem={x.tambem} titulo={x.titulo} resumo={resumo} aviso={x.faltou ? undefined : x.alerta}
            vazia={vazia} inicial={abertas.includes(x.id) ? "s" : "r"} altura={altura} memoria={`${prefixo}:${x.id}`}>
            {vazia ? null : x.conteudo}
          </Caixa>
        );
      })}
    </div>
  );
}
