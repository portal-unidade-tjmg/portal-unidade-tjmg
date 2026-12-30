"use client";
import { startTransition, useActionState, useMemo, useState } from "react";
import { agendarParaAdvogado, type EstadoAgendar } from "./acao";

const TZ = "America/Sao_Paulo";

function diaDe(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}
function rotuloDia(iso: string) {
  const s = new Date(iso).toLocaleDateString("pt-BR", { timeZone: TZ, weekday: "long", day: "2-digit", month: "2-digit" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function hora(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
}

export function FormAgendarInterno({ horarios, semPresencial }: { horarios: string[]; semPresencial: string[] }) {
  const [estado, acao, enviando] = useActionState<EstadoAgendar, FormData>(agendarParaAdvogado, {});
  const [modalidade, setModalidade] = useState<"video" | "presencial">("video");
  const dias = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const h of horarios) {
      const d = diaDe(h);
      if (modalidade === "presencial" && semPresencial.includes(d)) continue;
      m.set(d, [...(m.get(d) || []), h]);
    }
    return [...m.entries()];
  }, [horarios, modalidade, semPresencial]);

  if (estado.ok) {
    return (
      <section className="cartao" aria-live="polite">
        <h2 className="sec">Despacho agendado</h2>
        <p>
          <b>{estado.inicio ? rotuloDia(estado.inicio) + ", " + hora(estado.inicio) : ""}</b> · {estado.modalidade === "presencial" ? "presencial, no gabinete" : "por videoconferência"}.
        </p>
        <p>
          O advogado <b>{estado.nome}</b> recebeu a confirmação por e-mail em <b>{estado.email}</b>, com data, horário e
          {estado.modalidade === "presencial" ? " o endereço do Fórum" : " o link da videoconferência"}. O horário já entrou na Pauta.
        </p>
        <p className="muted" style={{ fontSize: 15 }}>Para marcar outro, recarregue a página.</p>
      </section>
    );
  }

  return (
    <form
      className="comp-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => acao(f));
      }}
    >
      <label className="campo">
        <span className="rot">Horário</span>
        <select name="inicio" className="ent" defaultValue="" required>
          <option value="" disabled>Escolha o horário livre</option>
          {dias.map(([d, hs]) => (
            <optgroup key={d} label={rotuloDia(hs[0])}>
              {hs.map((h) => <option key={h} value={h}>{hora(h)}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="campo">
        <span className="rot">Modalidade</span>
        <select name="modalidade" className="ent" value={modalidade} onChange={(e) => setModalidade(e.target.value === "presencial" ? "presencial" : "video")}>
          <option value="video">Videoconferência</option>
          <option value="presencial">Presencial, no gabinete</option>
        </select>
      </label>
      <label className="campo">
        <span className="rot">Nome do advogado(a)</span>
        <input name="nome" className="ent" maxLength={150} required placeholder="Nome completo" />
      </label>
      <label className="campo">
        <span className="rot">OAB</span>
        <input name="oab" className="ent" maxLength={40} required placeholder="123.456/MG" />
      </label>
      <label className="campo">
        <span className="rot">E-mail do advogado(a)</span>
        <input type="email" name="email" className="ent" maxLength={150} required placeholder="Para onde vai a confirmação" />
      </label>
      <label className="campo">
        <span className="rot">Telefone <span className="opc">opcional</span></span>
        <input name="telefone" className="ent" maxLength={30} placeholder="(31) 9…" />
      </label>
      <label className="campo">
        <span className="rot">Processo</span>
        <input name="processo" className="ent proc-ent" inputMode="numeric" maxLength={40} required placeholder="0000000-00.0000.8.13.0000" />
      </label>
      <label className="campo comp-inteiro">
        <span className="rot">Assunto</span>
        <textarea name="assunto" className="ent" rows={2} maxLength={500} required placeholder="O que será tratado no despacho." />
      </label>
      <div className="comp-inteiro comp-enviar">
        <button type="submit" className="btn btn-principal" disabled={enviando}>{enviando ? "Agendando…" : "Agendar para o advogado"}</button>
        <span className="muted comp-dica">O advogado recebe a confirmação por e-mail, com data, horário e link (ou endereço do Fórum).</span>
      </div>
      <p className="comp-msg" aria-live="polite">{estado.erro ? <span className="erro">{estado.erro}</span> : null}</p>
    </form>
  );
}
