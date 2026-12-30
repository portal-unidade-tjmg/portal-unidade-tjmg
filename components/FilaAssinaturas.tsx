import { BotaoAssinado } from "@/components/BotaoAssinado";
import type { Pedido } from "@/lib/dados";
import { separarProcessos } from "@/lib/texto";

const DIAS = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];

/** "10/12/2026 10:17:46" → hora em destaque e dia curto, como na pauta. */
function quando(recebido: string): { hora: string; dia: string } {
  const m = recebido.match(/^(\d{2})\/(\d{2})\/(\d{4})[,\s]+(\d{2}:\d{2})/);
  if (!m) return { hora: recebido, dia: "" };
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return { hora: m[4], dia: `${DIAS[d.getDay()]} ${m[1]}/${m[2]}` };
}

/** Fila de assinaturas no layout da agenda: hora à esquerda, ato em destaque, pastilhas e botão à direita. */
export function FilaAssinaturas({ pedidos, comBotao = false }: { pedidos: Pedido[]; comBotao?: boolean }) {
  return (
    <ul className="fa-lista">
      {pedidos.map((p, i) => {
        const { hora, dia } = quando(p.recebido);
        const m = p.obs.match(/^(Conferido por [^.]+)\.?\s*(.*)$/);
        const resto = m ? m[2] : p.obs;
        return (
          <li key={i} className={`fa-item ${p.cor}`}>
            <div className="fa-hora">
              <b>{hora}</b>
              {dia && <span>{dia}</span>}
            </div>
            <div className="fa-meio">
              {/* O número do processo é o título; depois, quem pediu; por fim, o ato. */}
              <div className="fa-ato proc-tit">{p.processo ? separarProcessos(p.processo).map((n, i) => <span key={i}>{i ? " · " : ""}<span style={{ whiteSpace: "nowrap" }}>{n}</span></span>) : p.ato}</div>
              <div className="fa-sub proc-quem">
                <span><b>{p.servidor}</b>{p.processo ? ` | ${p.ato}` : ""}</span>
                {m && <span className="etq-c verde">{m[1]}</span>}
              </div>
              {resto && <div className="fa-obs">{resto}</div>}
            </div>
            <div className="fa-fim">
              {p.sistema && <span className="fa-pill fa-sis">{p.sistema}</span>}
              <span className={`fa-pill fa-urg ${p.cor}`}>{p.urgencia}</span>
              {comBotao && <BotaoAssinado recebido={p.recebido} processo={p.processo} ato={p.ato} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
