"use client";
import { useActionState, useState, useTransition } from "react";
import { moverTarefa, type EstadoTarefa } from "@/app/(portal)/prioridades/acao";

const SETORES = ["CEJUSC", "Contadoria", "Secretaria", "Gabinete"];
const SITUACOES: Record<string, string> = { pendente: "Pendente", andamento: "Em andamento", finalizado: "Finalizado" };

type Props = {
  chave: string;
  mes: string;
  processo: string;
  setor: string;
  responsavel: string;
  situacao: string;
  por: string;
  em: string;
  equipe: string[];
  eu: string;
  magistrado?: boolean;
};

export function TarefaControle(p: Props) {
  const [estado, acao] = useActionState<EstadoTarefa, FormData>(moverTarefa, {});
  const [enviando, iniciar] = useTransition();
  const [editando, setEditando] = useState(false);
  const [atribuindo, setAtribuindo] = useState(false);
  const [alvo, setAlvo] = useState("");
  const [setor, setSetor] = useState(p.setor);
  const [resp, setResp] = useState(p.responsavel);
  const [sit, setSit] = useState(p.situacao);
  const equipe = p.responsavel && !p.equipe.includes(p.responsavel) ? [p.responsavel, ...p.equipe] : p.equipe;

  function enviar(extra: Record<string, string>) {
    const f = new FormData();
    const base = { chave: p.chave, mes: p.mes, processo: p.processo, setor, responsavel: resp, situacao: sit, ...extra };
    Object.entries(base).forEach(([k, v]) => f.set(k, v));
    iniciar(() => acao(f));
  }
  const salvar = (e: React.FormEvent) => { e.preventDefault(); enviar({}); setEditando(false); };
  const atalho = (a: string) => enviar({ atalho: a, setor: p.setor, responsavel: p.responsavel, situacao: p.situacao });

  return (
    <div className={`tarefa s-${p.situacao}`}>
      <div className="tarefa-linha">
        <span className={`tarefa-sit s-${p.situacao}`}>{SITUACOES[p.situacao]}</span>
        <span className={`tarefa-setor ${p.setor ? "" : "vazio"}`}>{p.setor || "Sem setor"}</span>
        {p.responsavel && <span className="tarefa-resp">{p.responsavel}</span>}
        <span className="tarefa-acoes">
          {p.situacao !== "finalizado" && p.responsavel !== p.eu && (
            <button type="button" className="btn-texto" disabled={enviando} onClick={() => atalho("assumir")}>Assumir</button>
          )}
          {p.situacao !== "finalizado" && (
            <button type="button" className="btn-texto" disabled={enviando} onClick={() => atalho("finalizar")}>Finalizar</button>
          )}
          {p.situacao === "finalizado" && (
            <button type="button" className="btn-texto" disabled={enviando} onClick={() => atalho("reabrir")}>Reabrir</button>
          )}
          {p.magistrado && p.situacao !== "finalizado" && p.equipe.length > 0 && (
            <button type="button" className="btn-texto" aria-expanded={atribuindo} onClick={() => { setAlvo(""); setEditando(false); setAtribuindo((v) => !v); }}>
              Atribuir a um servidor
            </button>
          )}
          <button type="button" className="btn-texto" onClick={() => { setAtribuindo(false); setEditando((v) => !v); }} aria-expanded={editando}>
            {editando ? "Fechar" : "Alterar"}
          </button>
        </span>
      </div>

      {atribuindo && (
        <div className="escolher-alvo">
          <select className="ent" aria-label="Atribuir a" value={alvo} onChange={(e) => setAlvo(e.target.value)}>
            <option value="">Atribuir a...</option>
            {p.equipe.filter((n) => n !== p.responsavel).map((n) => <option key={n}>{n}</option>)}
          </select>
          <button
            type="button"
            className="btn btn-principal btn-p"
            disabled={enviando || !alvo}
            onClick={() => { enviar({ atalho: "atribuir", alvo, setor: p.setor, responsavel: p.responsavel, situacao: p.situacao }); setAtribuindo(false); }}
          >
            Atribuir
          </button>
          <span className="dica">O servidor passa a responsável, a situação vai para Em andamento e ele recebe aviso por e-mail.</span>
        </div>
      )}

      {editando && (
        <form className="tarefa-form" onSubmit={salvar}>
          <label>
            <span className="rot">Setor</span>
            <select className="ent" value={setor} onChange={(e) => setSetor(e.target.value)}>
              <option value="">Sem setor</option>
              {SETORES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>
            <span className="rot">Servidor responsável</span>
            <select className="ent" value={resp} onChange={(e) => setResp(e.target.value)}>
              <option value="">Ninguém ainda</option>
              {equipe.map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <label>
            <span className="rot">Situação</span>
            <select className="ent" value={sit} onChange={(e) => setSit(e.target.value)}>
              {Object.entries(SITUACOES).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
          </label>
          <button type="submit" className="btn btn-principal" disabled={enviando}>Salvar</button>
        </form>
      )}

      <p className="tarefa-rodape muted" aria-live="polite">
        {enviando ? "Salvando…" : estado.erro ? <span className="erro">{estado.erro}</span> : p.por ? `Última alteração por ${p.por} em ${p.em}` : "Ainda não movimentado"}
      </p>
    </div>
  );
}
