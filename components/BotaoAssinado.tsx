"use client";
import { startTransition, useActionState } from "react";
import { marcarAssinado, type EstadoAssin } from "@/app/(portal)/magistrado/acao";

export function BotaoAssinado({ recebido, processo, ato }: { recebido: string; processo: string; ato: string }) {
  const [estado, acao, enviando] = useActionState<EstadoAssin, FormData>(marcarAssinado, {});
  if (estado.ok) return <span className="assin-ok">Assinado{estado.finalizou ? " · providência finalizada" : ""}</span>;
  return (
    <span className="assin-acao">
      <button
        type="button"
        className="btn btn-linha btn-p"
        disabled={enviando}
        onClick={() => {
          const f = new FormData();
          f.set("recebido", recebido);
          f.set("processo", processo);
          f.set("ato", ato);
          startTransition(() => acao(f));
        }}
      >
        {enviando ? "Marcando…" : "Assinado"}
      </button>
      {estado.erro && <span className="erro" role="alert">{estado.erro}</span>}
    </span>
  );
}
