"use client";
import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { conferir, dataBr, QUEM_NOME, RECORTE_NOME, type Conferencia, type Frente, type Item } from "@/lib/raiox-modelo";
import { marcarFeito, publicarRodada } from "@/app/(portal)/raio-x/acao";
import { FormProvidencia } from "./Providencias";

const ST: Record<string, [string, string]> = {
  critico: ["Crítico", "var(--urgent)"], serio: ["Sério", "#39586D"], atencao: ["Atenção", "var(--amber)"],
  bom: ["Bom", "var(--petrol)"], nd: ["Referência", "var(--slate)"], nao_lido: ["Não lido", "var(--slate)"],
};
const nf = (n: number | null | undefined) => (n == null ? "?" : n.toLocaleString("pt-BR"));
const LISTAS: Record<string, string> = { riscos: "riscos", decurso: "decursos", etiquetaExtincao: "extinção conferida", poderPublico: "poder público", lotes: "lotes", antigos: "antigos" };

/* ====================== Envio da rodada ====================== */
export function EnviarRodada({ rodadaNoAr, hoje }: { rodadaNoAr: string | null; hoje: string }) {
  const [aberto, setAberto] = useState(false);
  const [conf, setConf] = useState<(Conferencia & { texto: string; nome: string }) | null>(null);
  const [msg, setMsg] = useState<{ ok?: boolean; texto: string } | null>(null);
  const [enviando, iniciar] = useTransition();
  const arq = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const limpar = () => { setConf(null); if (arq.current) arq.current.value = ""; };

  function ler(f: File | undefined) {
    setMsg(null);
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) { setConf({ erro: true, checagens: [{ tipo: "erro", texto: "Arquivo grande demais (mais de 4 MB)." }], texto: "", nome: f.name }); return; }
    const rd = new FileReader();
    rd.onload = () => { const t = String(rd.result || ""); setConf({ ...conferir(t, rodadaNoAr, hoje), texto: t, nome: f.name }); };
    rd.readAsText(f);
  }
  function publicar() {
    if (!conf || conf.erro) return;
    const texto = conf.texto;
    iniciar(async () => {
      const r = await publicarRodada(texto);
      if (r.ok) { setMsg({ ok: true, texto: "Rodada publicada. A página já mostra os dados novos." }); limpar(); setAberto(false); router.refresh(); }
      else setMsg({ texto: r.erro || "Não foi possível publicar." });
    });
  }

  return (
    <div className="rx-envio">
      <button type="button" className="btn btn-principal" onClick={() => { setAberto(!aberto); setMsg(null); }} aria-expanded={aberto}>
        {aberto ? "Fechar envio" : "Enviar rodada"}
      </button>
      {msg && <p className={msg.ok ? "rx-ok" : "rx-erro"} role="status">{msg.texto}</p>}
      {aberto && (
        <div className="painel rx-up">
          <h2>Enviar rodada do raio-x</h2>
          <p className="muted">
            Arquivo <code>dados-painel-AAAA-MM-DD.json</code> gerado pela skill. O portal confere o arquivo e mostra o resumo; a rodada só vai ao ar
            depois de &quot;Publicar&quot;. As rodadas anteriores ficam guardadas na pasta do Drive.
          </p>
          <label className="rx-drop">
            <span>Escolher arquivo</span>
            <input ref={arq} type="file" accept=".json,application/json" onChange={(e) => ler(e.target.files?.[0])} />
          </label>
          {conf && (
            <>
              <ul className="rx-chk">
                {conf.checagens.map((c, i) => <li key={i} className={`rx-c-${c.tipo}`}>{c.texto}</li>)}
              </ul>
              {conf.erro ? (
                <p className="rx-erro">Arquivo recusado. Nada foi alterado.</p>
              ) : conf.resumo && (
                <>
                  <div className="rx-res">
                    <div><b>{dataBr(conf.resumo.dataCorte)}</b><span>data de corte</span></div>
                    <div><b>{dataBr(conf.resumo.validoAte)}</b><span>válida até</span></div>
                    <div><b>{conf.resumo.frentes}</b><span>frentes</span></div>
                    {Object.entries(conf.resumo.listas).map(([k, n]) => <div key={k}><b>{nf(n)}</b><span>{LISTAS[k] || k}</span></div>)}
                    <div><b>{nf(conf.resumo.sigilosos)}</b><span>em segredo de justiça</span></div>
                  </div>
                  <div className="rx-acoes">
                    <button type="button" className="btn btn-principal" disabled={enviando} onClick={publicar}>{enviando ? "Publicando…" : "Publicar esta rodada"}</button>
                    <button type="button" className="btn btn-linha" disabled={enviando} onClick={limpar}>Cancelar</button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ====================== Foco e listas ====================== */
type Props = {
  rodada: string;
  completo: boolean;
  setor: "gabinete" | "secretaria" | null;
  rotulo: string;
  frentes: Frente[];
  itens: Item[];
  feitos: string[];
  podeProvidencia: boolean;
  equipe: string[];
};

const ABAS = ["juiz", "gabinete", "secretaria", "chefia"] as const;
const EXPLICA: Record<string, string> = {
  juiz: "Só o que depende do juiz: medidas protetivas e urgências.",
  gabinete: "Decidir: medidas protetivas, urgentes, réus presos, Meta 2 e decursos que pedem decisão.",
  secretaria: "Cumprir: decursos com ato ordinatório, baixas confirmadas, conclusões imediatas e pendências antes de arquivar.",
  chefia: "Conferir e organizar: etiquetas indevidas ou desatualizadas, processos a conferir nos autos e lotes.",
};

export function FocoRaioX({ rodada, completo, setor, rotulo, frentes, itens, feitos, podeProvidencia, equipe }: Props) {
  const [aba, setAba] = useState<(typeof ABAS)[number]>("juiz");
  const [frente, setFrente] = useState("");
  const [busca, setBusca] = useState("");
  const [feito, setFeito] = useState<Set<string>>(() => new Set(feitos));
  const [erro, setErro] = useState("");
  const [prov, setProv] = useState<string | null>(null);
  const [, iniciar] = useTransition();
  const lista = useRef<HTMLElement>(null);
  const titulo = Object.fromEntries(frentes.map((f) => [f.id, f.t]));
  const doJuiz = (i: Item) => i.fr === "mpu" || i.fr === "urg";

  const base = useMemo(() => (!completo ? itens : aba === "juiz" ? itens.filter(doJuiz) : itens.filter((i) => i.q === aba)), [completo, itens, aba]);
  const frs = [...new Set(base.map((i) => i.fr))];
  const so = busca.replace(/\D/g, "");
  const linhas = base.filter((i) => (!frente || i.fr === frente) && (!so || (i.n || "").replace(/\D/g, "").includes(so)));
  const feitas = linhas.filter((i) => feito.has(i.k)).length;

  const proprias = completo ? frentes.map((f, i) => ({ f, i, n: null as number | null }))
    : frentes.map((f, i) => ({ f, i, n: itens.filter((x) => x.fr === f.id).length })).filter((o) => (o.n || 0) > 0);
  const outras = completo ? [] : frentes.filter((f) => !proprias.some((o) => o.f === f));

  function ver(id: string) {
    if (completo) {
      const f = frentes.find((x) => x.id === id);
      if (f?.q === "juiz" && (id === "mpu" || id === "urg")) setAba("juiz");
      else {
        const c: Record<string, number> = {};
        for (const i of itens) if (i.fr === id) c[i.q] = (c[i.q] || 0) + 1;
        const q = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
        if (q) setAba(q as (typeof ABAS)[number]);
      }
    }
    setFrente(id);
    lista.current?.scrollIntoView({ behavior: "smooth" });
  }
  function alternar(k: string, v: boolean) {
    setErro("");
    setFeito((s) => { const n = new Set(s); if (v) n.add(k); else n.delete(k); return n; });
    iniciar(async () => {
      const r = await marcarFeito(rodada, k, v);
      if (!r.ok) {
        setErro(r.erro || "Não foi possível gravar.");
        setFeito((s) => { const n = new Set(s); if (v) n.delete(k); else n.add(k); return n; });
      }
    });
  }

  return (
    <>
      <section className="rx-sec" aria-labelledby="rx-foco">
        <h2 id="rx-foco">{completo ? "Foco da equipe" : proprias.length ? "As suas frentes" : "Nenhuma frente do seu setor nesta rodada"}</h2>
        <p className="muted">
          {completo ? `${frentes.length} frentes, da mais grave à menos grave. Cada uma diz quem age, quantos processos alcança e quando conta como feita.`
            : proprias.length ? `O que cabe a ${rotulo}. O número é o de processos com o seu setor.` : "Abaixo, o resumo do que a comarca está tratando."}
        </p>
        <div className="rx-fco">
          {proprias.map(({ f, i, n }) => {
            const [rot, cor] = ST[f.st] || ST.nd;
            const temItens = itens.some((x) => x.fr === f.id);
            return (
              <article key={f.id} className="rx-fc" style={{ ["--c" as string]: cor }}>
                <div className="rx-fc-hd"><span className="rx-chip">{rot}</span><span className="rx-ord">{i + 1}ª frente</span></div>
                <h3>{f.t}</h3>
                <div className="rx-al"><b>{nf(n ?? f.al)}</b><span>{n != null ? "para o seu setor" : f.als}</span></div>
                <p>{f.pq}</p>
                <dl>
                  <dt>Quem age</dt><dd><span className={`rx-who rx-${f.q}`}>{QUEM_NOME[f.q] || f.q}</span></dd>
                  <dt>Feito quando</dt><dd>{f.feito}</dd>
                  <dt>Prazo</dt><dd>{f.pr}</dd>
                </dl>
                {f.parc && n == null && <span className="rx-parc">{f.parc}</span>}
                <div className="rx-acoes">
                  {temItens && <button type="button" className="btn btn-principal" onClick={() => ver(f.id)}>Ver os processos</button>}
                  {!temItens && f.id === "pp" && completo && <a className="btn btn-linha" href="#rx-pp">Ver o bloco</a>}
                  {podeProvidencia && <button type="button" className="btn btn-linha" onClick={() => setProv(prov === f.id ? null : f.id)} aria-expanded={prov === f.id}>Criar providência</button>}
                </div>
                {podeProvidencia && prov === f.id && (
                  <div className="rx-prov">
                    <FormProvidencia equipe={equipe} aoSalvar={() => setProv(null)}
                      sugestao={{ origem: "Análise de processo", descricao: `Raio-X: ${f.t}.\nFeito quando: ${f.feito}${f.pr ? `\nPrazo: ${f.pr}` : ""}` }} />
                  </div>
                )}
              </article>
            );
          })}
        </div>
        {outras.length > 0 && (
          <div className="rx-outras">
            <h3>Outras frentes da comarca</h3>
            {outras.map((f) => {
              const [rot, cor] = ST[f.st] || ST.nd;
              return (
                <div key={f.id} style={{ ["--c" as string]: cor }}>
                  <span className="rx-chip">{rot}</span><span className="rx-ot">{f.t}</span><span className={`rx-who rx-${f.q}`}>{QUEM_NOME[f.q] || f.q}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {(completo || itens.length > 0) && (
        <section className="rx-sec" ref={lista} aria-labelledby="rx-lista">
          <h2 id="rx-lista">{completo ? "O que é com cada equipe" : "A sua lista"}</h2>
          <p className="muted">{completo ? "Cada equipe tem a sua aba. " : "Os processos das suas frentes. "}Marque &quot;feito&quot; quando tratar o processo; a marcação vale para toda a equipe e some na próxima rodada.</p>
          <div className="painel rx-lp">
            {completo && (
              <div className="rx-abas" role="tablist">
                {ABAS.map((q) => (
                  <button key={q} type="button" role="tab" aria-selected={aba === q} onClick={() => { setAba(q); setFrente(""); }}>
                    {QUEM_NOME[q]} <small>{nf(q === "juiz" ? itens.filter(doJuiz).length : itens.filter((i) => i.q === q).length)}</small>
                  </button>
                ))}
              </div>
            )}
            {completo && <p className="rx-explica">{EXPLICA[aba]}</p>}
            <div className="rx-filtros">
              <label>Frente
                <select className="ent" value={frente} onChange={(e) => setFrente(e.target.value)}>
                  <option value="">Todas</option>
                  {frs.map((f) => <option key={f} value={f}>{titulo[f] || f}</option>)}
                </select>
              </label>
              <label>Número do processo
                <input className="ent" inputMode="numeric" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="ex.: 5000349" />
              </label>
              <span className="muted">{nf(linhas.length)} itens{feitas ? ` · ${feitas} feitos` : ""}</span>
            </div>
            {erro && <p className="rx-erro" role="alert">{erro}</p>}
            <div className="rx-scroll">
              <table className="rx-tab">
                <thead><tr><th>Processo</th><th>Frente</th><th>Situação</th><th>O que fazer</th><th>Onde está</th></tr></thead>
                <tbody>
                  {linhas.length === 0 && <tr><td colSpan={5} className="muted">Nada com esses filtros.</td></tr>}
                  {linhas.map((i) => (
                    <tr key={i.k} className={feito.has(i.k) ? "rx-feito" : ""}>
                      <td data-l="Processo">
                        {i.n ? (
                          <><span className="rx-proc">{i.n}</span>{" "}
                            <button type="button" className="rx-cp" onClick={() => navigator.clipboard?.writeText(i.n || "").catch(() => {})}>copiar</button></>
                        ) : <b>{nf(i.qtd)} processos</b>}
                        <label className="rx-fx"><input type="checkbox" checked={feito.has(i.k)} onChange={(e) => alternar(i.k, e.target.checked)} /> feito</label>
                      </td>
                      <td data-l="Frente">{titulo[i.fr] || i.fr}<small>{RECORTE_NOME[i.r] || i.r}</small></td>
                      <td data-l="Situação">{i.destaque && <b className="rx-hot">{i.destaque} </b>}{i.situacao}{i.detalhe && <small>{i.detalhe}</small>}</td>
                      <td data-l="O que fazer">{i.fazer}</td>
                      <td data-l="Onde está">{i.fila}{i.tempo && <small>{i.tempo}</small>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
