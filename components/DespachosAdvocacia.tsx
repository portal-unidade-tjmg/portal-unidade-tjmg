"use client";

import { useActionState } from "react";
import { converterDespacho, type EstadoConversao } from "@/app/(portal)/prioridades/acao";
import { HIPOTESES } from "@/lib/hipoteses";
import { recado } from "@/components/Recado";
import { apresentarProcesso } from "@/lib/texto";

export type DespachoView = { id: string; quando: string; dia: "hoje" | "amanhã" | "realizado" | ""; nome: string; oab: string; processo: string; assunto: string; presencial: boolean; convertido: boolean };

const SETORES = ["Gabinete", "Secretaria", "Contadoria", "CEJUSC"];

function Converter({ d, equipe }: { d: DespachoView; equipe: string[] }) {
  const [estado, acao, enviando] = useActionState<EstadoConversao, FormData>(async (antes, f) => {
    const r = await converterDespacho(antes, f).catch((): EstadoConversao => ({ erro: "Não salvou: sem conexão com o portal. Tente de novo." }));
    if (r.ok) recado("Convertido em pedido de prioridade.");
    return r;
  }, {});
  return (
    <form action={acao} className="dx-form">
      <input type="hidden" name="id" value={d.id} />
      <label className="dx-int"><span>Por que tem prioridade</span>
        <select name="hipotese" className="ent" defaultValue="urgencia">
          <option value="urgencia">Urgência concreta reconhecida pelo juízo (art. 12, § 2º, IX, do CPC)</option>
          {HIPOTESES.filter((h) => h.id !== "outra").map((h) => <option key={h.id} value={h.id}>{h.rotulo} ({h.base})</option>)}
        </select>
      </label>
      <label className="dx-int"><span>Motivo (o advogado vê este texto)</span><textarea name="motivo" className="ent" rows={2} maxLength={1200} required defaultValue={d.assunto} /></label>
      <label><span>Setor</span><select name="setor" className="ent" defaultValue="Gabinete">{SETORES.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label><span>Quem cuida (opcional)</span><select name="responsavel" className="ent" defaultValue=""><option value="">Decidir depois</option>{equipe.map((n) => <option key={n}>{n}</option>)}</select></label>
      {estado.erro && <p className="erro dx-int" role="alert">{estado.erro}</p>}
      <div className="dx-int dx-ac"><button type="submit" className="btn btn-principal" disabled={enviando}>{enviando ? "Convertendo…" : "Converter em prioridade"}</button>
        <small>O despacho continua marcado. O advogado passa a ver o pedido na mesa dele, com o andamento.</small></div>
    </form>
  );
}

/** Despachos marcados pela advocacia, com a conversão em pedido de prioridade (juiz e quem trabalha na mesa dele). */
export function DespachosAdvocacia({ itens, equipe, podeConverter }: { itens: DespachoView[]; equipe: string[]; podeConverter: boolean }) {
  return (
    <div className="dx">
      {itens.map((d) => (
        <div key={d.id} className="pl-caixa">
          <details className="pv-linha pl">
            <summary>
              <span className="pl-tx">
                <span className="pl-etqs">
                  <span className={`pl-etq tn${d.dia === "hoje" ? " urg" : ""}`}>{d.quando}</span>
                  <span className="pl-etq">{d.presencial ? "presencial" : "videoconferência"}</span>
                  {d.convertido && <span className="pl-etq sit verde">já é pedido de prioridade</span>}
                </span>
                <span className="pl-tit">{d.nome}</span>
                {d.assunto && <span className="pl-desc">{d.assunto}</span>}
                <span className="pl-meta">{d.processo && <span className="tn pl-num">{apresentarProcesso(d.processo)}</span>}{d.oab && <span>OAB {d.oab}</span>}</span>
              </span>
              {podeConverter && !d.convertido ? <span className="dx-bt">Converter em prioridade</span> : <svg className="pl-seta" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 7.5l5 5 5-5" /></svg>}
            </summary>
            <div className="pv-aberta">
              {podeConverter && !d.convertido ? <Converter d={d} equipe={equipe} /> : <p className="dx-txt">{d.assunto || "O advogado não informou o assunto."}{d.convertido && " Este processo já está em Pedidos avulsos."}</p>}
            </div>
          </details>
        </div>
      ))}
    </div>
  );
}
