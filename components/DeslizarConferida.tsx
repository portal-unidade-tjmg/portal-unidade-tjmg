"use client";

import { startTransition, useActionState } from "react";
import { mudarProvidencia, type EstadoProv } from "@/app/(portal)/providencias/acao";
import { Deslizar } from "@/components/Deslizar";
import { recado } from "@/components/Recado";

/** Deslizar para conferir: finaliza a providência cumprida, o mesmo que "Finalizar" dentro dela. */
export function DeslizarConferida({ id, titulo }: { id: string; titulo: string }) {
  const [estado, acao, enviando] = useActionState<EstadoProv, FormData>(async (antes, f) => {
    const r = await mudarProvidencia(antes, f).catch((): EstadoProv => ({ erro: "Não salvou: sem conexão com o portal. Tente de novo." }));
    if (r.ok) recado("Providência conferida e finalizada.");
    return r;
  }, {});
  const envia = () => {
    const f = new FormData();
    f.set("id", id);
    f.set("situacao", "finalizada");
    startTransition(() => acao(f));
  };
  if (estado.ok) return <span className="assin-ok desliza-ok">✓ Conferida</span>;
  return <Deslizar texto="conferida" rotulo={`Conferir e finalizar: ${titulo}`} enviando={enviando} erro={estado.erro} confirmar={envia} />;
}
