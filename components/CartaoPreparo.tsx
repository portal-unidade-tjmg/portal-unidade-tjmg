"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assumirPreparo,
  atribuirPreparo,
  liberarPreparo,
  marcarItem,
  marcarPronta,
  mudarPerfil,
  reabrirPreparo,
  salvarPreparo,
  type EstadoPrep,
} from "@/app/(portal)/pauta/preparo/acao";
import {
  completa,
  contaveis,
  dataD,
  ddmm,
  entre,
  estadoFase,
  estadoMarco,
  estItem,
  itemVencido,
  FASES,
  feitos,
  FORMAS,
  INTIMACAO,
  MARCOS,
  NOME_PERFIL,
  PAPEIS,
  PERFIL,
  SITUACOES,
  type Checklist,
  type Intimacao,
  type ItemCheck,
  type Participante,
  type Preparo,
} from "@/lib/preparo-tipos";

type Base = { id: string; data: string; titulo: string; processo: string; crime?: boolean };

const ATALHOS: [string, string][] = [
  ["Parte autora", "+ Parte"],
  ["Advogado(a)", "+ Advogado(a)"],
  ["Testemunha", "+ Testemunha"],
  ["Vítima", "+ Vítima"],
  ["Outro", "+ Outro"],
];

/** "14/12/2026 10:32" → "14/12, 10h32" */
const curto = (em: string) => {
  const m = /^(\d\d)\/(\d\d)\/\d{4} (\d\d):(\d\d)/.exec(em);
  return m ? `${m[1]}/${m[2]}, ${m[3]}h${m[4]}` : em;
};
/** Chave para ordenar datas "dd/mm/aaaa hh:mm" (ou ISO). */
const chave = (em: string) => {
  const m = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/.exec(em);
  return m ? `${m[3]}${m[2]}${m[1]}${m[4]}${m[5]}` : em.replace(/\D/g, "").slice(0, 12);
};

export function CartaoPreparo({
  base,
  quando,
  dia,
  hoje,
  diasFaltam,
  alerta,
  prep,
  eu,
  podeForcar,
  magistrado = false,
  equipe = [],
  podeNa,
  podePerfil,
}: {
  base: Base;
  quando: string;
  dia: string;
  hoje: string;
  diasFaltam: number;
  alerta: boolean;
  prep: Preparo;
  eu: string;
  podeForcar: boolean;
  magistrado?: boolean;
  equipe?: string[];
  /** Pode marcar "não se aplica" nas tarefas deste setor. */
  podeNa: { Secretaria: boolean; Gabinete: boolean };
  podePerfil: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [verNa, setVerNa] = useState(false);
  const [verHist, setVerHist] = useState(false);
  const [atribuindo, setAtribuindo] = useState(false);
  const [alvo, setAlvo] = useState("");
  // cópia local da checklist: a marcação aparece na hora e é gravada em seguida, uma de cada vez
  const [check, setCheck] = useState<Checklist>(prep.check);
  const [pronta, setPronta] = useState(prep.situacao === "pronta");
  const [risco, setRisco] = useState(prep.situacao === "risco");
  const [parts, setParts] = useState<Participante[]>(prep.participantes || []);
  const [obs, setObs] = useState(prep.obs || "");
  const [msg, setMsg] = useState<{ ok?: boolean; erro?: string } | null>(null);
  const [enviando, iniciar] = useTransition();
  const [gravando, setGravando] = useState(0);
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const router = useRouter();
  // quando a página volta do servidor (gravação própria ou de outra pessoa), a cópia local acompanha
  useEffect(() => {
    if (gravando > 0) return;
    setCheck(prep.check);
    setPronta(prep.situacao === "pronta");
    setRisco(prep.situacao === "risco");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prep]);

  const meu = prep.responsavel === eu;
  const deOutro = Boolean(prep.responsavel) && !meu;
  const f = feitos(check);
  const t = contaveis(check).length;
  const estado = pronta ? "pronta" : risco ? "risco" : prep.situacao === "pendente" && !Object.keys(check.m).length ? "pendente" : "conferencia";

  const rodar = (fn: () => Promise<EstadoPrep>) =>
    iniciar(async () => {
      const r = await fn();
      setMsg(r);
      if (r.ok) router.refresh();
    });

  /** Aplica já na tela, grava em fila e, se der erro, volta como estava. */
  const gravar = (novo: Checklist, novaPronta: boolean, fn: () => Promise<EstadoPrep>) => {
    const antes = { check, pronta };
    setCheck(novo);
    setPronta(novaPronta);
    setMsg(null);
    setGravando((n) => n + 1);
    fila.current = fila.current.then(async () => {
      const r = await fn().catch(() => ({ erro: "Não foi possível salvar agora. Tente de novo." }) as EstadoPrep);
      setGravando((n) => n - 1);
      if (r.erro) {
        setCheck(antes.check);
        setPronta(antes.pronta);
        setMsg(r);
      } else router.refresh();
    });
  };
  const agora = () => {
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, "0");
    return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  };
  const item = (id: string, op: "ok" | "limpar" | "na" | "aplica") => {
    const c: Checklist = { ...check, m: { ...check.m } };
    const it = FASES.flatMap((fa) => fa.itens).find((x) => x.id === id);
    if (op === "ok" || op === "na") c.m[id] = { s: op, por: eu, em: agora() };
    else delete c.m[id];
    const acao = { ok: "marcou: ", na: "marcou não se aplica: ", limpar: "desmarcou: ", aplica: "voltou a aplicar: " }[op] + (it?.txt || "");
    c.log = [{ em: agora(), por: eu, acao }, ...check.log];
    gravar(c, pronta && op !== "limpar" && op !== "aplica", () => marcarItem(base, id, op));
  };
  const perfilSw = (k: string) => {
    const ligar = !check.perfil.includes(k);
    const c: Checklist = { ...check, perfil: ligar ? [...check.perfil, k] : check.perfil.filter((x) => x !== k), log: [{ em: agora(), por: eu, acao: `perfil: ${ligar ? "com" : "sem"} ${NOME_PERFIL[k].toLowerCase()}` }, ...check.log] };
    gravar(c, pronta && (!ligar || completa(c)), () => mudarPerfil(base, k, ligar));
  };

  const mudar = (i: number, campo: keyof Participante, v: string) => setParts((l) => l.map((p, j) => (j === i ? { ...p, [campo]: v } : p)));
  const novo = (papel: string) =>
    setParts((l) => [...l, { papel, nome: "", forma: "Presencial", intimacao: papel === "Advogado(a)" ? "intimado" : "pendente", obs: "" }]);

  const htmlItem = (it: ItemCheck) => {
    const e = estItem(check, it.id);
    if ((e === "na" || e === "naP") && !verNa) return null;
    const s = check.m[it.id];
    const prazo = dataD(dia, it.d);
    const n = entre(hoje, prazo);
    const venceu = itemVencido(dia, hoje, it.d);
    const podeDispensar = e === "" && podeNa[it.setor];
    return (
      <div key={it.id} className={`pk-item${e === "ok" ? " ok" : e ? " na" : ""}`}>
        <input
          type="checkbox"
          id={`pk-${base.id}-${it.id}`}
          checked={e === "ok"}
          disabled={e === "na" || e === "naP"}
          onChange={(ev) => item(it.id, ev.target.checked ? "ok" : "limpar")}
        />
        <span className="pk-txt">
          <label htmlFor={`pk-${base.id}-${it.id}`}>{it.txt}</label>
          {it.ref && !base.crime && <span className="pk-ref"> {it.ref}</span>}
          {it.setor === "Gabinete" && <span className="pk-setor">Gabinete</span>}
          {e === "ok" && s && <span className="pk-quem">✓ {s.por} · {curto(s.em)}</span>}
          {e === "na" && s && <span className="pk-quem">não se aplica · {s.por} · {curto(s.em)}</span>}
          {e === "naP" && it.se && <span className="pk-quem">não se aplica pelo perfil: sem “{NOME_PERFIL[it.se]}”</span>}
        </span>
        <span className="pk-lado">
          {e === "" && it.fase !== "dep" && <span className={`pk-prazo${venceu ? " v" : n < 0 ? " antes" : ""}`}>{n < 0 ? "prazo era " : "até "}{ddmm(prazo)}</span>}
          {podeDispensar && <button type="button" className="pk-na" onClick={() => item(it.id, "na")}>não se aplica</button>}
          {e === "na" && podeNa[it.setor] && <button type="button" className="pk-na" onClick={() => item(it.id, "aplica")}>aplica-se</button>}
        </span>
      </div>
    );
  };

  // histórico: as marcações (com o item) e o que o Apps Script registra (assumir, atribuir, situação)
  const hist = [
    ...check.log,
    ...prep.historico.filter((h) => !/^Checklist atualizado$/.test(h.acao) && !/^Situação: (Pronta|Em conferência)$/.test(h.acao)),
  ].sort((a, b) => chave(b.em).localeCompare(chave(a.em)));
  const nOcultos = FASES.flatMap((fa) => fa.itens).filter((it) => ["na", "naP"].includes(estItem(check, it.id))).length;

  return (
    <article className={`prep prep-${estado}${alerta && !pronta ? " prep-alerta" : ""}`}>
      <div className="prep-topo">
        <div className="prep-quando tn">
          <b>{quando}</b>
          <span className={`prep-dias${alerta && !pronta ? " prep-dias-urg" : ""}`}>{diasFaltam === 0 ? "hoje" : diasFaltam === 1 ? "amanhã" : `em ${diasFaltam} dias`}</span>
        </div>
        <div className="prep-tit">
          <div className="prep-t">{base.titulo}</div>
          {base.processo && <div className="proc">{base.processo}</div>}
          {check.perfil.length > 0 && <div className="pk-pils">{check.perfil.map((k) => <span key={k}>{NOME_PERFIL[k]}</span>)}</div>}
        </div>
        <span className="pk-prog">
          <span className={`prep-sit s-${estado}`}>{SITUACOES[estado]}</span>
          <b className="tn">{f}/{t}</b> <small>itens</small>
          <span className="pk-barra"><i style={{ width: `${t ? Math.round((f / t) * 100) : 0}%` }} /></span>
        </span>
      </div>

      <ol className="pk-regua" aria-label="Marcos antes da audiência">
        {MARCOS.map((m) => {
          const e = estadoMarco(check, pronta, dia, hoje, m);
          return (
            <li key={m.d} className={e}>
              <i aria-hidden="true" />
              <b className="tn">{m.d ? `D−${m.d}` : "D"} · {ddmm(dataD(dia, m.d))}</b>
              {m.nome}
              <span>{e === "na" ? "não se aplica" : e === "atraso" ? "atrasado" : e === "hoje" ? "hoje" : e === "feito" ? "feito" : m.q || ""}</span>
            </li>
          );
        })}
      </ol>

      <div className="prep-linha">
        <span className="prep-resp">
          {prep.responsavel ? <>Preparo com <b>{prep.responsavel}</b></> : <span className="prep-sem">Ninguém assumiu ainda</span>}
          {gravando > 0 && <span className="muted"> · salvando…</span>}
        </span>
        <span className="prep-acoes">
          <a className="btn btn-p" href={`/extrato-audiencia/${encodeURIComponent(base.id)}`}>Extrato</a>
          {!prep.responsavel && (
            <button type="button" className="btn btn-principal btn-p" disabled={enviando} onClick={() => rodar(() => assumirPreparo(base))}>
              Assumir o preparo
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
              Deixar o preparo
            </button>
          )}
          <button type="button" className="btn btn-linha btn-p" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
            {aberto ? "Fechar" : "Abrir a checklist"}
          </button>
        </span>
      </div>
      {atribuindo && !prep.responsavel && (
        <div className="escolher-alvo">
          <select className="ent" aria-label="Atribuir a" value={alvo} onChange={(e) => setAlvo(e.target.value)}>
            <option value="">Atribuir a...</option>
            {equipe.map((n) => <option key={n}>{n}</option>)}
          </select>
          <button type="button" className="btn btn-principal btn-p" disabled={enviando || !alvo} onClick={() => { setAtribuindo(false); rodar(() => atribuirPreparo(base, alvo)); }}>
            Atribuir
          </button>
          <span className="dica">O preparo vai para o servidor escolhido, com aviso por e-mail.</span>
        </div>
      )}
      {msg?.erro && <p className="prep-erro" role="alert">{msg.erro}</p>}

      {aberto && (
        <div className="prep-corpo">
          <div className="pk-perfil">
            <span>Perfil:</span>
            {PERFIL.map(([k, nome]) => (
              <button type="button" key={k} aria-pressed={check.perfil.includes(k)} disabled={!podePerfil} onClick={() => perfilSw(k)}>{nome}</button>
            ))}
            <label className="pk-ver"><input type="checkbox" checked={verNa} onChange={(e) => setVerNa(e.target.checked)} /> mostrar o que não se aplica ({nOcultos})</label>
          </div>
          {!podePerfil && <p className="pk-regra">O perfil da audiência fica com a Secretaria. Qualquer pessoa marca um item como feito; “não se aplica” só quem é do setor da tarefa.</p>}

          <div className="pk-fases">
            {FASES.map((fa) => {
              const ef = estadoFase(check, dia, hoje, fa);
              const ocultos = fa.itens.filter((it) => ["na", "naP"].includes(estItem(check, it.id))).length;
              const qd = fa.id === "dep" ? `após ${ddmm(dia)}` : fa.abre === fa.prazo ? `D−${fa.prazo} · ${ddmm(dataD(dia, fa.prazo))}` : `até D−${fa.prazo} · ${ddmm(dataD(dia, fa.prazo))}`;
              return (
                <div key={fa.id} className={`pk-fase ${ef}`}>
                  <header>
                    <h3>
                      {fa.nome}
                      <span className={`pk-chip ${ef}`}>{ef === "ok" ? "concluída" : ef === "atrasada" ? "atrasada" : ef === "agora" ? "agora" : fa.id === "dep" ? "após a audiência" : `abre ${ddmm(dataD(dia, fa.abre))}`}</span>
                    </h3>
                    <small className="tn">{qd}</small>
                  </header>
                  {fa.itens.map(htmlItem)}
                  {ocultos > 0 && !verNa && <div className="pk-ocultos">+ {ocultos} que não se aplica{ocultos > 1 ? "m" : ""}</div>}
                </div>
              );
            })}
          </div>

          <div className="prep-fim">
            {pronta ? (
              <span className="pk-pe">
                <span className="prep-sit s-pronta">Pronta</span>
                <button type="button" className="btn btn-linha btn-p" disabled={gravando > 0} onClick={() => gravar(check, false, () => reabrirPreparo(base))}>Reabrir</button>
              </span>
            ) : (
              <span className="pk-pe">
                <button type="button" className="btn btn-principal" disabled={!completa(check) || gravando > 0} onClick={() => gravar(check, true, () => marcarPronta(base))}>
                  Marcar como pronta
                </button>
                <span className="muted">{completa(check) ? "Tudo conferido. Fica registrado quem fez a conferência final." : `Faltam ${t - f} ite${t - f === 1 ? "m" : "ns"} para marcar como pronta.`}</span>
              </span>
            )}
          </div>

          <details className="pk-mais">
            <summary>Participantes, observações e risco de redesignação</summary>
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
              <textarea className="ent" rows={3} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: testemunha não localizada; MP pediu nova diligência; sala passiva da comarca X confirmada." />
            </label>
            <div className="prep-fim">
              <label className="pk-risco"><input type="checkbox" checked={risco} onChange={(e) => setRisco(e.target.checked)} /> Risco de redesignação</label>
              <button type="button" className="btn btn-principal" disabled={enviando} onClick={() => rodar(() => salvarPreparo(base, { risco, participantes: parts, obs }))}>
                {enviando ? "Salvando…" : "Salvar participantes e observações"}
              </button>
            </div>
            {msg?.ok && <p className="prep-ok" role="status">Salvo.</p>}
          </details>

          {hist.length > 0 && (
            <div className="pk-hist">
              <h3>
                Histórico
                {hist.length > 5 && <button type="button" onClick={() => setVerHist((v) => !v)}>{verHist ? "ver menos" : `ver tudo (${hist.length})`}</button>}
              </h3>
              <ol>
                {(verHist ? hist : hist.slice(0, 5)).map((h, i) => (
                  <li key={i}><span className="tn">{curto(h.em)}</span><b>{h.por}</b><span>{h.acao}</span></li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
