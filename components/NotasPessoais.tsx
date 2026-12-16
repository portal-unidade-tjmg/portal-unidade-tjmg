"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { mudarNota, type EstadoNota } from "@/app/(portal)/mesa/acao";

export type NotaView = { id: string; em: string; texto: string; prazo: string; feita: boolean };

const br = (d: string) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "");

/** Prazos e anotações pessoais — o diário de cada um na Minha mesa. Só o dono vê; as do juiz, também quem trabalha na mesa dele (`de`). */
export function NotasPessoais({ notas, hoje, de = "" }: { notas: NotaView[]; hoje: string; de?: "" | "juiz" }) {
  const [estado, acao, ocupado] = useActionState<EstadoNota, FormData>(mudarNota, {});
  const [quando, setQuando] = useState<"" | "hoje" | "amanha" | "data">("");
  const amanha = new Date(Date.parse(hoje + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
  const form = useRef<HTMLFormElement>(null);
  const ultimo = useRef(0);
  useEffect(() => {
    if (estado.ok && estado.vez && estado.vez !== ultimo.current) {
      ultimo.current = estado.vez;
      form.current?.reset();
    }
  }, [estado]);
  const enviar = (op: "alternar" | "apagar", id: string) => {
    const f = new FormData();
    f.set("op", op);
    f.set("de", de);
    f.set("id", id);
    startTransition(() => acao(f));
  };
  const abertas = [...notas].filter((n) => !n.feita).sort((a, b) => (a.prazo || "9999-99-99").localeCompare(b.prazo || "9999-99-99"));
  const feitas = notas.filter((n) => n.feita);
  const linha = (n: NotaView) => (
    <li key={n.id} className={n.prazo && n.prazo <= hoje ? "vence" : ""}>
      <button type="button" className="nt-ok" aria-label={`Marcar "${n.texto.slice(0, 40)}" como feita`} disabled={ocupado} onClick={() => enviar("alternar", n.id)}><i aria-hidden="true" /></button>
      <span className="nt-tx">{n.texto}</span>
      {n.prazo && <span className="nt-pz tn">{n.prazo < hoje ? `venceu em ${br(n.prazo)}` : n.prazo === hoje ? "hoje" : br(n.prazo)}</span>}
    </li>
  );
  return (
    <div className="nt">
      <form
        ref={form}
        className="nt-novo"
        onReset={() => setQuando("")}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          f.set("op", "criar");
          f.set("de", de);
          f.set("prazo", quando === "data" ? String(f.get("prazo") || "") : quando === "hoje" ? hoje : quando === "amanha" ? amanha : "");
          startTransition(() => acao(f));
        }}
      >
        <label className="nt-campo"><span className="sr-only">Nova anotação</span><input name="texto" maxLength={500} autoComplete="off" placeholder="Anotar algo…" required /></label>
        <div className="nt-pe">
          <div className="nt-quando" role="group" aria-label="Prazo">
            {([["", "Sem prazo"], ["hoje", "Hoje"], ["amanha", "Amanhã"], ["data", "Outro dia"]] as const).map(([k, t]) => (
              <button key={k} type="button" aria-pressed={quando === k} onClick={() => setQuando(k)}>{t}</button>
            ))}
            {quando === "data" && <input type="date" name="prazo" required min={hoje} aria-label="Dia do prazo" />}
          </div>
          <button type="submit" className="btn btn-principal" disabled={ocupado}>{ocupado ? "Salvando…" : "Guardar"}</button>
        </div>
      </form>
      {estado.erro && <p className="nt-erro" role="alert">{estado.erro}</p>}
      {abertas.length ? <ul className="nt-l">{abertas.map(linha)}</ul> : <p className="nt-vazio">Nenhuma anotação pendente.</p>}
      {feitas.length > 0 && (
        <details className="nt-feitas">
          <summary>Feitas ({feitas.length})</summary>
          <ul className="nt-l">
            {feitas.map((n) => (
              <li key={n.id} className="feita">
                <span className="nt-tx">{n.texto}</span>
                <span className="nt-ac">
                  <button type="button" className="btn-texto" disabled={ocupado} onClick={() => enviar("alternar", n.id)}>Reabrir</button>
                  <button type="button" className="btn-texto perigo" disabled={ocupado} onClick={() => enviar("apagar", n.id)}>Apagar</button>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
