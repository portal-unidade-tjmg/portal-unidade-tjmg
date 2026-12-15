"use client";
import { useActionState, useState, useTransition } from "react";
import { moverTarefa, type EstadoTarefa } from "@/app/(portal)/prioridades/acao";

const SETORES = ["CEJUSC", "Contadoria", "Secretaria", "Gabinete"];
const SITUACOES: Record<string, string> = { pendente: "Pendente", andamento: "Em andamento", finalizado: "Finalizado", sem_prioridade: "Sem prioridade legal", ordem_prioridades: "Na ordem das prioridades legais", urgencia: "Urgência concreta" };
const encerrada = (s: string) => s === "finalizado" || s === "sem_prioridade" || s === "ordem_prioridades";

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
  const [negando, setNegando] = useState(false);
  const [naOrdem, setNaOrdem] = useState(false);
  // a "ordem das prioridades" só faz sentido no pedido de prioridade legal (feito na tela de despacho)
  const legal = p.chave.startsWith("A|");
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
          {!encerrada(p.situacao) && p.responsavel !== p.eu && (
            <button type="button" className="btn-texto" disabled={enviando} onClick={() => atalho("assumir")}>Assumir</button>
          )}
          {!encerrada(p.situacao) && (
            <button type="button" className="btn-texto" disabled={enviando} onClick={() => atalho("finalizar")}>Finalizar</button>
          )}
          {!encerrada(p.situacao) && (
            <button type="button" className="btn-texto perigo" disabled={enviando} aria-expanded={negando} onClick={() => { setAtribuindo(false); setEditando(false); setNaOrdem(false); setNegando((v) => !v); }}>Não é prioridade legal</button>
          )}
          {!encerrada(p.situacao) && legal && p.situacao !== "urgencia" && (
            <button type="button" className="btn-texto urgente" disabled={enviando} onClick={() => atalho("urgencia")}>Tem urgência concreta</button>
          )}
          {!encerrada(p.situacao) && legal && (
            <button type="button" className="btn-texto" disabled={enviando} aria-expanded={naOrdem} onClick={() => { setAtribuindo(false); setEditando(false); setNegando(false); setNaOrdem((v) => !v); }}>Segue a ordem das prioridades</button>
          )}
          {encerrada(p.situacao) && (
            <button type="button" className="btn-texto" disabled={enviando} onClick={() => atalho("reabrir")}>Reabrir</button>
          )}
          {p.magistrado && !encerrada(p.situacao) && p.equipe.length > 0 && (
            <button type="button" className="btn-texto" aria-expanded={atribuindo} onClick={() => { setAlvo(""); setEditando(false); setAtribuindo((v) => !v); }}>
              Atribuir a um servidor
            </button>
          )}
          <button type="button" className="btn-texto" onClick={() => { setAtribuindo(false); setEditando((v) => !v); }} aria-expanded={editando}>
            {editando ? "Fechar" : "Alterar"}
          </button>
        </span>
      </div>

      {negando && (
        <div className="escolher-alvo tarefa-neg">
          <p>O advogado verá na Minha mesa dele: <i>“Dr(a)., o pedido foi analisado e não configura prioridade legal. O processo seguirá o fluxo do art. 12 do CPC, pela ordem cronológica de conclusão.”</i></p>
          <button type="button" className="btn btn-principal btn-p" disabled={enviando} onClick={() => { atalho("semprioridade"); setNegando(false); }}>Confirmar: sem prioridade legal</button>
          <button type="button" className="btn-texto" onClick={() => setNegando(false)}>Voltar</button>
        </div>
      )}

      {naOrdem && (
        <div className="escolher-alvo tarefa-neg">
          <p>O advogado verá na Minha mesa dele: <i>“Dr(a)., o processo tem prioridade legal, mas não foi demonstrada a urgência concreta que justifique a análise antes dos demais. Ele seguirá a ordem cronológica de conclusão das demais prioridades legais (art. 12, § 3º, do CPC).”</i></p>
          <button type="button" className="btn btn-principal btn-p" disabled={enviando} onClick={() => { atalho("ordemprioridades"); setNaOrdem(false); }}>Confirmar: na ordem das prioridades</button>
          <button type="button" className="btn-texto" onClick={() => setNaOrdem(false)}>Voltar</button>
        </div>
      )}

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
