"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { assumirPreparo, atribuirPreparo, liberarPreparo, salvarPreparo } from "@/app/(portal)/pauta/preparo/acao";
import { FORMAS, INTIMACAO, ITENS, PAPEIS, SITUACOES, type EstadoItem, type Intimacao, type Participante, type Preparo, type Situacao } from "@/lib/preparo-tipos";

type Base = { id: string; data: string; titulo: string; processo: string };

const ATALHOS: [string, string][] = [
  ["Parte autora", "+ Parte"],
  ["Advogado(a)", "+ Advogado(a)"],
  ["Testemunha", "+ Testemunha"],
  ["Vítima", "+ Vítima"],
  ["Outro", "+ Outro"],
];

export function CartaoPreparo({
  base,
  quando,
  diasFaltam,
  alerta,
  prep,
  eu,
  podeForcar,
  magistrado = false,
  equipe = [],
}: {
  base: Base;
  quando: string;
  diasFaltam: number;
  alerta: boolean;
  prep: Preparo;
  eu: string;
  podeForcar: boolean;
  magistrado?: boolean;
  equipe?: string[];
}) {
  const [aberto, setAberto] = useState(false);
  const [atribuindo, setAtribuindo] = useState(false);
  const [alvo, setAlvo] = useState("");
  const [sit, setSit] = useState<Situacao>(prep.situacao === "pendente" ? "conferencia" : prep.situacao);
  const [itens, setItens] = useState<Preparo["itens"]>(prep.itens || {});
  const [parts, setParts] = useState<Participante[]>(prep.participantes || []);
  const [obs, setObs] = useState(prep.obs || "");
  const [msg, setMsg] = useState<{ ok?: boolean; erro?: string } | null>(null);
  const [enviando, iniciar] = useTransition();
  const router = useRouter();

  const meu = prep.responsavel === eu;
  const deOutro = Boolean(prep.responsavel) && !meu;
  const feitos = ITENS.filter((i) => itens[i.k] === "ok" || itens[i.k] === "na").length;
  const faltaIntimar = parts.filter((p) => p.intimacao === "pendente" || p.intimacao === "expedida" || p.intimacao === "nao-localizado").length;

  const rodar = (f: () => Promise<{ ok?: boolean; erro?: string }>) =>
    iniciar(async () => {
      const r = await f();
      setMsg(r);
      if (r.ok) router.refresh();
    });

  const setItem = (k: string, v: EstadoItem) => setItens((x) => ({ ...x, [k]: x[k as keyof typeof x] === v ? "" : v }));
  const mudar = (i: number, campo: keyof Participante, v: string) => setParts((l) => l.map((p, j) => (j === i ? { ...p, [campo]: v } : p)));
  const novo = (papel: string) =>
    setParts((l) => [...l, { papel, nome: "", forma: "Presencial", intimacao: papel === "Advogado(a)" ? "intimado" : "pendente", obs: "" }]);

  const estado = prep.situacao;
  return (
    <article className={`prep prep-${estado}${alerta ? " prep-alerta" : ""}`}>
      <div className="prep-topo">
        <div className="prep-quando tn">
          <b>{quando}</b>
          <span className={`prep-dias${alerta ? " prep-dias-urg" : ""}`}>{diasFaltam === 0 ? "hoje" : diasFaltam === 1 ? "amanhã" : `em ${diasFaltam} dias`}</span>
        </div>
        <div className="prep-tit">
          <div className="prep-t">{base.titulo}</div>
          {base.processo && <div className="proc">{base.processo}</div>}
        </div>
        <span className={`prep-sit s-${estado}`}>{SITUACOES[estado]}</span>
      </div>

      <div className="prep-linha">
        <span className="prep-resp">
          {prep.responsavel ? <>Conferência com <b>{prep.responsavel}</b></> : <span className="prep-sem">Ninguém assumiu ainda</span>}
          {(ITENS.length && (feitos > 0 || parts.length > 0)) ? <span className="muted"> · {feitos}/{ITENS.length} itens · {parts.length} participante{parts.length === 1 ? "" : "s"}{faltaIntimar ? `, ${faltaIntimar} sem intimação confirmada` : ""}</span> : null}
        </span>
        <span className="prep-acoes">
          {!prep.responsavel && (
            <button type="button" className="btn btn-principal btn-p" disabled={enviando} onClick={() => rodar(() => assumirPreparo(base))}>
              Assumir conferência
            </button>
          )}
          {!prep.responsavel && magistrado && equipe.length > 0 && (
            <button type="button" className="btn-texto" aria-expanded={atribuindo} disabled={enviando} onClick={() => { setAlvo(""); setAtribuindo((v) => !v); }}>
              Atribuir a um servidor
            </button>
          )}
          {deOutro && podeForcar && (
            <button type="button" className="btn-texto" disabled={enviando} onClick={() => rodar(() => assumirPreparo(base, true))}>
              Assumir no lugar
            </button>
          )}
          {meu && (
            <button type="button" className="btn-texto" disabled={enviando} onClick={() => rodar(() => liberarPreparo(base))}>
              Deixar a conferência
            </button>
          )}
          <button type="button" className="btn btn-linha btn-p" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
            {aberto ? "Fechar" : meu || !prep.responsavel ? "Conferir" : "Ver conferência"}
          </button>
        </span>
      </div>
      {atribuindo && !prep.responsavel && (
        <div className="escolher-alvo">
          <select className="ent" aria-label="Atribuir a" value={alvo} onChange={(e) => setAlvo(e.target.value)}>
            <option value="">Atribuir a...</option>
            {equipe.map((n) => <option key={n}>{n}</option>)}
          </select>
          <button
            type="button"
            className="btn btn-principal btn-p"
            disabled={enviando || !alvo}
            onClick={() => { setAtribuindo(false); rodar(() => atribuirPreparo(base, alvo)); }}
          >
            Atribuir
          </button>
          <span className="dica">A conferência vai para o servidor escolhido, com aviso por e-mail.</span>
        </div>
      )}
      {msg?.erro && <p className="prep-erro" role="alert">{msg.erro}</p>}
      {msg?.ok && !aberto && <p className="prep-ok" role="status">Salvo.</p>}

      {aberto && (
        <div className="prep-corpo">
          <fieldset className="prep-check">
            <legend>Checklist</legend>
            {ITENS.map((i) => (
              <div className="prep-item" key={i.k}>
                <span>{i.t}</span>
                <span className="prep-tri" role="group" aria-label={i.t}>
                  {([["ok", "Feito"], ["pendente", "Pendente"], ["na", "Não se aplica"]] as [EstadoItem, string][]).map(([v, r]) => (
                    <button type="button" key={v} className={`tri-${v}${itens[i.k] === v ? " on" : ""}`} aria-pressed={itens[i.k] === v} onClick={() => setItem(i.k, v)}>
                      {r}
                    </button>
                  ))}
                </span>
              </div>
            ))}
          </fieldset>

          <fieldset className="prep-parts">
            <legend>Participantes</legend>
            {parts.length === 0 && <p className="muted" style={{ margin: "4px 0 10px", fontSize: 14 }}>Cadastre quem precisa estar na audiência e acompanhe a intimação de cada um.</p>}
            {parts.map((p, i) => (
              <div className="prep-part" key={i}>
                <select aria-label="Papel" className="ent" value={p.papel} onChange={(e) => mudar(i, "papel", e.target.value)}>
                  {PAPEIS.map((x) => <option key={x}>{x}</option>)}
                </select>
                <input aria-label="Nome" className="ent" placeholder="Nome" value={p.nome} onChange={(e) => mudar(i, "nome", e.target.value)} />
                <select aria-label="Forma de participação" className="ent" value={p.forma} onChange={(e) => mudar(i, "forma", e.target.value)}>
                  {FORMAS.map((x) => <option key={x}>{x}</option>)}
                </select>
                <select aria-label="Intimação" className={`ent int-${p.intimacao}`} value={p.intimacao} onChange={(e) => mudar(i, "intimacao", e.target.value as Intimacao)}>
                  {Object.entries(INTIMACAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <input aria-label="Observação" className="ent" placeholder="Observação (endereço, sala passiva, ID...)" value={p.obs} onChange={(e) => mudar(i, "obs", e.target.value)} />
                <button type="button" className="prep-x" aria-label={`Remover ${p.nome || p.papel}`} onClick={() => setParts((l) => l.filter((_, j) => j !== i))}>×</button>
              </div>
            ))}
            <div className="prep-add">
              {ATALHOS.map(([papel, rot]) => (
                <button type="button" key={papel} className="chip" onClick={() => novo(papel)}>{rot}</button>
              ))}
            </div>
          </fieldset>

          <label className="prep-obs">
            <span>Observações</span>
            <textarea className="ent" rows={3} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: testemunha Fulano não localizada; MP pediu nova diligência; sala passiva da comarca X confirmada." />
          </label>

          <div className="prep-fim">
            <span className="prep-sits" role="radiogroup" aria-label="Situação">
              {(["conferencia", "pronta", "risco"] as Situacao[]).map((s) => (
                <button type="button" key={s} role="radio" aria-checked={sit === s} className={`sit-${s}${sit === s ? " on" : ""}`} onClick={() => setSit(s)}>
                  {SITUACOES[s]}
                </button>
              ))}
            </span>
            <button
              type="button"
              className="btn btn-principal"
              disabled={enviando}
              onClick={() => rodar(() => salvarPreparo(base, { situacao: sit, itens, participantes: parts, obs }))}
            >
              {enviando ? "Salvando…" : "Salvar conferência"}
            </button>
          </div>
          {msg?.ok && <p className="prep-ok" role="status">Conferência salva.</p>}

          {prep.historico.length > 0 && (
            <details className="prep-hist">
              <summary>Histórico ({prep.historico.length})</summary>
              <ol>
                {prep.historico.slice().reverse().map((h, i) => (
                  <li key={i} className="tn"><span className="muted">{h.em}</span> · <b>{h.por}</b> · {h.acao}</li>
                ))}
              </ol>
            </details>
          )}
        </div>
      )}
    </article>
  );
}

