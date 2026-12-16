"use client";

import { startTransition, useActionState } from "react";
import { marcarAssinado, type EstadoAssin } from "@/app/(portal)/magistrado/acao";
import { Deslizar } from "@/components/Deslizar";

/** Deslizar para marcar um pedido da fila como assinado. */
export function DeslizarAssinado({ recebido, processo, ato }: { recebido: string; processo: string; ato: string }) {
  const [estado, acao, enviando] = useActionState<EstadoAssin, FormData>(marcarAssinado, {});
  const envia = () => {
    const f = new FormData();
    f.set("recebido", recebido);
    f.set("processo", processo);
    f.set("ato", ato);
    startTransition(() => acao(f));
  };
  if (estado.ok) return <span className="assin-ok desliza-ok">✓ Assinado{estado.finalizou ? " · providência finalizada" : ""}</span>;
  return <Deslizar texto="assinado" rotulo={`Marcar como assinado: ${ato}, processo ${processo}`} enviando={enviando} erro={estado.erro} confirmar={envia} />;
}
