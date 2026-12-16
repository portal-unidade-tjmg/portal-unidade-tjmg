"use client";
import { useEffect, useRef, useState } from "react";
import { horaDe, minutosAte, restaPct, tempoTxt } from "@/lib/maxima";
import { apresentarProcesso, apresentarTexto, nomeCurto } from "@/lib/texto";
import type { ProvView } from "./Providencias";

/** Relógio de minuto em minuto; começa vazio para o servidor e o navegador desenharem a mesma coisa. */
export function useMinutos(limite: string) {
  const [m, setM] = useState<number | null>(null);
  useEffect(() => {
    const ler = () => setM(minutosAte(limite, Date.now()));
    ler();
    const t = setInterval(ler, 10_000);
    return () => clearInterval(t);
  }, [limite]);
  return m;
}

/** Etiqueta nas listas: "Máxima urgência · até 14:30 · faltam 42 min". */
export function EtiquetaMaxima({ limite }: { limite: string }) {
  const m = useMinutos(limite);
  return <span className="mx-etq">Máxima urgência · até {horaDe(limite)}{m !== null && <> · {tempoTxt(m)}</>}</span>;
}

/**
 * Janela que aparece em qualquer página do portal para quem recebeu uma providência de máxima urgência (ou para o setor
 * inteiro, enquanto ninguém assumiu). Quem faz ou apoia só sai com uma resposta; o setor, o juiz e a assessoria podem fechar (`aoFechar`). Depois de "Vou fazer agora", fica a faixa com o tempo até a tarefa ser cumprida.
 */
export function AlertaMaxima({ p, aceita, apoio = false, fila = false, ocupado = false, erro = "", aoAceitar, aoRecusar, aoAbrir, aoFechar }: { p: ProvView; aceita: boolean; apoio?: boolean; fila?: boolean; ocupado?: boolean; erro?: string; aoAceitar: () => void; aoRecusar: (motivo: string) => void; aoAbrir: () => void; aoFechar?: () => void }) {
  const caixa = useRef<HTMLDialogElement>(null);
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const limite = p.limite || "";
  const m = useMinutos(limite);
  const setor = p.setorDestino && !p.responsavel;
  useEffect(() => {
    const d = caixa.current;
    if (!d) return;
    if (!aceita && !d.open) d.showModal();
    if (aceita && d.open) d.close();
  }, [aceita, p.id]);
  const titulo = p.comando || apresentarTexto(p.descricao);
  const passou = m !== null && m <= 0;
  if (aceita) {
    return (
      <div className="mx-faixa" role="status">
        <div>
          <b className="tn">{m === null ? "" : tempoTxt(m)}</b>
          <span><strong>Até as {horaDe(limite)}: {titulo}</strong>{p.processo && <i className="tn">{apresentarProcesso(p.processo)}</i>}</span>
          <button type="button" onClick={aoAbrir}>Abrir a tarefa</button>
        </div>
      </div>
    );
  }
  return (
    <dialog ref={caixa} className="mx-dlg" aria-labelledby="mx-t" onCancel={(e) => { e.preventDefault(); aoFechar?.(); }}>
      <header>
        <p>Máxima urgência</p>
        <div className="mx-rel">{m === null || Math.abs(m) < 60 ? <b className="tn">{m === null ? "–" : Math.abs(m)}</b> : <b className="tn">{Math.floor(Math.abs(m) / 60)}<small>h</small>{String(Math.abs(m) % 60).padStart(2, "0")}</b>}<span>{m !== null && Math.abs(m) >= 60 ? (passou ? "de atraso" : "para concluir") : passou ? "minutos de atraso" : m === 1 ? "minuto para concluir" : "minutos para concluir"}<strong className="tn">até as {horaDe(limite)}</strong></span></div>
        <i aria-hidden="true"><i style={{ width: `${m === null ? 100 : restaPct(p.em, limite, Date.now())}%` }} /></i>
      </header>
      <div className="mx-corpo">
        <h2 id="mx-t">{titulo}</h2>
        {p.comando && <p>{apresentarTexto(p.descricao)}</p>}
        <dl>
          {p.processo && <div><dt>Processo</dt><dd className="tn">{apresentarProcesso(p.processo)}{p.sistema ? ` · ${p.sistema}` : ""}</dd></div>}
          <div><dt>Pedido por</dt><dd>{nomeCurto(p.por)}, às {p.em.slice(11, 16)}</dd></div>
          {apoio && <div><dt>Com</dt><dd>{nomeCurto(p.responsavel || p.para)}; você está em apoio</dd></div>}
          {!apoio && aoFechar && !setor && <div><dt>Com</dt><dd>{nomeCurto(p.responsavel || p.para)}{p.situacao === "andamento" ? ", já em andamento" : ""}</dd></div>}
          {setor && <div><dt>Para</dt><dd>Setor {p.setorDestino}; {fila ? "quem responder primeiro assume" : "ninguém assumiu ainda"}</dd></div>}
        </dl>
        {erro && <p className="erro mx-erro" role="alert">{erro}</p>}
        {aoFechar ? (
          <div className="mx-ac"><button type="button" className="mx-sim" autoFocus disabled={ocupado} onClick={fila ? aoAceitar : aoAbrir}>{ocupado ? "Salvando…" : fila ? "Eu assumo agora" : "Abrir a tarefa"}</button><button type="button" className="mx-nao" onClick={aoFechar}>Fechar</button></div>
        ) : recusando ? (
          <form onSubmit={(e) => { e.preventDefault(); if (motivo.trim()) aoRecusar(motivo.trim()); }}>
            <label><span>Por que não consegue agora?</span><input autoFocus className="ent" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: estou em audiência até as 16h" /></label>
            <p className="mx-nota">{nomeCurto(p.por)} é avisado na hora, por e-mail, para passar a tarefa a outra pessoa.</p>
            <div className="mx-ac"><button type="submit" className="mx-sim" disabled={!motivo.trim() || ocupado}>Avisar {nomeCurto(p.por).split(" ")[0]}</button><button type="button" className="mx-nao" onClick={() => setRecusando(false)}>Voltar</button></div>
          </form>
        ) : (
          <div className="mx-ac"><button type="button" className="mx-sim" autoFocus disabled={ocupado} onClick={aoAceitar}>{ocupado ? "Salvando…" : apoio ? "Estou ciente" : "Vou fazer agora"}</button><button type="button" className="mx-nao" onClick={() => setRecusando(true)}>Não consigo agora</button></div>
        )}
      </div>
    </dialog>
  );
}
