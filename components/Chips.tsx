/**
 * Semáforo e situação em forma e texto (decisão de 23/12: chumbo, azul e cinza, sem depender de cor).
 * Cada chip tem um símbolo próprio, para funcionar em tela preta e branca.
 */
export type Situacao = "risco" | "atencao" | "pronta" | "pendente" | "feito" | "negativa";

const ROTULO: Record<Situacao, { texto: string; simbolo: string; classe: string }> = {
  risco: { texto: "Em risco", simbolo: "◆", classe: "aud-chip aud-risco" },
  atencao: { texto: "Atenção", simbolo: "▲", classe: "aud-chip aud-atencao" },
  pronta: { texto: "Preparada", simbolo: "■", classe: "aud-chip aud-ok" },
  pendente: { texto: "Pendente", simbolo: "●", classe: "aud-chip aud-neutro" },
  feito: { texto: "Feito", simbolo: "■", classe: "aud-chip aud-ok" },
  negativa: { texto: "Negativa", simbolo: "◆", classe: "aud-chip aud-risco" },
};

export function Chip({ situacao, texto }: { situacao: Situacao; texto?: string }) {
  const r = ROTULO[situacao];
  return (
    <span className={r.classe}>
      <span aria-hidden="true">{r.simbolo}</span> {texto ?? r.texto}
    </span>
  );
}
