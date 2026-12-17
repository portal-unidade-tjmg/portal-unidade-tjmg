"use client";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { comunicar, type EstadoRede } from "../acao";
import { IconeCheck } from "@/components/icones";
import { mascaraProc, processoValido, type TipoPeca } from "@/lib/rede-tipos";

type Props = { tipos: TipoPeca[]; hoje: string; antes?: { id: string; tipo: string; processo: string; doc: string; juntada: string } };

export function FormRede(p: Props) {
  const [vez, setVez] = useState(0);
  return <Form key={vez} {...p} outra={() => setVez((v) => v + 1)} />;
}

function Form({ tipos, hoje, antes, outra }: Props & { outra: () => void }) {
  const [estado, acao, enviando] = useActionState<EstadoRede, FormData>(
    (a, f) => comunicar(a, f).catch((): EstadoRede => ({ erro: "Não enviou: sem conexão com o portal. Tente de novo." })), {});
  const [juntou, setJuntou] = useState<"" | "sim" | "nao">(antes ? "sim" : "");
  const [tipo, setTipo] = useState(antes?.tipo || "");
  const [proc, setProc] = useState(antes?.processo || "");
  const [doc, setDoc] = useState(antes?.doc || "");
  const [data, setData] = useState(antes?.juntada || hoje);
  const completo = proc.length === 25, procOk = processoValido(proc);
  const falta = [!procOk && "o número do processo", !doc && "o número do documento", !data && "a data da juntada"].filter(Boolean).join(", ");

  if (estado.ok) {
    return (
      <section className="pedido-ok" aria-live="polite">
        <span className="pedido-ok-ic"><IconeCheck size={26} /></span>
        <h2>Comunicação enviada</h2>
        <p>{estado.resumo}</p>
        <p>{estado.alerta ? "A Secretaria e o juiz foram avisados por e-mail." : "A Secretaria recebeu o aviso."}</p>
        <div className="pedido-ok-acoes">
          {antes ? null : <button type="button" className="btn btn-principal" onClick={outra}>Comunicar outra peça</button>}
          <Link href="/rede" className="btn btn-linha">Ver as comunicações</Link>
        </div>
      </section>
    );
  }
  return (
    <form className="pedido desp-passos" noValidate onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => acao(f)); }}>
      <input type="hidden" name="juntada_feita" value={juntou} /><input type="hidden" name="tipo" value={tipo} />{antes && <input type="hidden" name="id" value={antes.id} />}
      <fieldset className="dp-etapa">
        <legend><i className="tn">1</i>A peça já foi juntada aos autos?</legend>
        <div className="dp-escolhas">
          <button type="button" className="dp-escolha" aria-pressed={juntou === "sim"} onClick={() => setJuntou("sim")}><b>Sim, já está no processo</b><span>Tenho o número do processo e do documento.</span></button>
          <button type="button" className="dp-escolha" aria-pressed={juntou === "nao"} onClick={() => setJuntou("nao")}><b>Ainda não</b><span>Não juntei, ou não há processo.</span></button>
        </div>
        {juntou === "nao" && (
          <div className="dp-alerta" role="status">
            <b>Junte a peça ao processo e volte aqui.</b>
            <p>O portal não recebe pedido, documento nem relato. Risco atual à criança ou ao adolescente: acione o Conselho Tutelar ou a polícia. Fora do expediente, o plantão judiciário.</p>
          </div>
        )}
      </fieldset>
      {juntou === "sim" && (
        <fieldset className="dp-etapa dp-entra">
          <legend><i className="tn">2</i>O que foi juntado?</legend>
          <div className="dp-escolhas">
            {tipos.map((t) => <button key={t.t} type="button" className="dp-escolha" aria-pressed={tipo === t.t} onClick={() => setTipo(t.t)}><b>{t.t}</b>{t.alerta && <span className="rd-al">Avisa o Juízo na hora</span>}</button>)}
          </div>
        </fieldset>
      )}
      {juntou === "sim" && tipo && (
        <fieldset className="dp-etapa dp-entra">
          <legend><i className="tn">3</i>Onde está?</legend>
          <label className="campo">
            <span className="rot">Número do processo</span>
            <input name="processo" className="ent proc-ent" inputMode="numeric" autoComplete="off" placeholder="0000000-00.0000.8.13.0000" value={proc} onChange={(e) => setProc(mascaraProc(e.target.value))} aria-invalid={completo && !procOk} aria-describedby="rd-proc" />
            <span id="rd-proc" className="rd-erro" role="status">{completo && !procOk ? "O número não confere. Veja se algum algarismo está trocado." : ""}</span>
          </label>
          <div className="campo-duplo">
            <label className="campo"><span className="rot">ID do documento <span className="opc">no eproc, o número do evento</span></span><input name="doc" className="ent" inputMode="numeric" autoComplete="off" value={doc} onChange={(e) => setDoc(e.target.value.replace(/\D/g, "").slice(0, 15))} /></label>
            <label className="campo"><span className="rot">Data da juntada</span><input name="juntada" type="date" className="ent" max={hoje} value={data} onChange={(e) => setData(e.target.value)} /></label>
          </div>
          <p className="dp-nota">Não há campo para nome, relato ou anexo. O processo corre em segredo de justiça.</p>
          {estado.erro && <div className="erro" role="alert">{estado.erro}</div>}
          <div className="pedido-enviar">
            <span className="muted">{falta ? `Falta: ${falta}.` : "Tudo pronto para enviar."}</span>
            <button type="submit" className="btn btn-principal" disabled={enviando || Boolean(falta)}>{enviando ? "Enviando…" : antes ? "Reenviar ao Juízo" : "Comunicar ao Juízo"}</button>
          </div>
        </fieldset>
      )}
    </form>
  );
}
