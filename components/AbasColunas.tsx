"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { AbaPaisagem } from "./AbasPaisagem";

/** Bloco-resumo de outra página do portal (faixa "Acompanhar"). `abas`: abas da mesa que ele absorve e abre no lugar. */
export type ResumoMesa = { id: string; titulo: string; linhas: string[]; alerta?: string; href: string; abrir: string; abas?: string[] };
const CONSULTA = ["unidade", "numeros", "notas", "carga"];

/**
 * Minha mesa em três faixas (21/12/2026):
 * "Fazer agora" (blocos lado a lado, com os primeiros itens à vista e os botões de sempre; "Ver todos" abre o resto no lugar),
 * "Acompanhar" (um bloco-resumo por página do portal, com o botão "Abrir") e "Consultar" (uma linha por assunto, fechada).
 * Recebe as mesmas abas que o AbasPaisagem recebia; o que está zerado desce para "Sem pendência agora".
 */
/** Títulos enxutos dos blocos. A contagem ao lado completa o sentido. */
const CURTOS: Record<string, string> = {
  "Para assinar": "Assinar", "Providências com você": "Resolver", "Providências com o juiz": "Resolver (juiz)", "Para conferir": "Conferir",
  "Pedidas por você": "Aguardando", "Pedidas pelo juiz": "Aguardando (juiz)", "Pauta de hoje": "Pauta de hoje", "Audiências em risco": "Audiências em risco",
  "Despachos com advogados": "Advogados", "Avisos a validar": "Aprovar avisos", "Toda a unidade": "Equipe", "Números do TJMG": "Acervo",
  "Suas anotações": "Lembretes", "Anotações do juiz": "Lembretes do juiz", "Com você": "Fazer", "Fila dos seus setores": "Fila do setor",
  "Documentos prontos": "Pedir assinatura", "Minutas por encaminhar": "Encaminhar minutas", "Preparo das audiências": "Preparar", "Tarefas cumpridas": "Cumpridas",
  "Conferir antes da assinatura": "Conferir",
};
const curto = (t: string) => CURTOS[t] || (t.startsWith("Fila: ") ? "Fila do setor" : t.replace(/: quem está com o quê$/, ""));

export function AbasColunas({ abas, rotulo, resumos }: { abas: AbaPaisagem[]; rotulo: string; inicial?: string; resumos?: ResumoMesa[] }) {
  const [abertos, setAbertos] = useState<string[]>([]);
  // Blocos de "Fazer agora": sempre inteiros (sem corte no meio); a seta do cabeçalho recolhe o bloco todo (29/12/2026).
  const [fechados, setFechados] = useState<string[]>([]);
  const caixa = useRef<HTMLDivElement>(null);
  const atuais = useRef(abas);
  useEffect(() => { atuais.current = abas; }, [abas]);
  const resumosAtuais = useRef(resumos);
  useEffect(() => { resumosAtuais.current = resumos; }, [resumos]);
  useEffect(() => {
    const ir = (h: string) => {
      const a = h && atuais.current.find((x) => x.id === h || x.tambem?.includes(h));
      if (!a) return;
      // Aba absorvida por um bloco-resumo ("Pauta de hoje" dentro de "Pauta"): abre o resumo, com a lista dentro.
      const alvo = resumosAtuais.current?.find((r) => r.abas?.includes(a.id))?.id || a.id;
      setAbertos((l) => (l.includes(alvo) ? l : [...l, alvo]));
      setFechados((l) => l.filter((x) => x !== alvo && x !== a.id));
      requestAnimationFrame(() => caixa.current?.querySelector(`#ap-${CSS.escape(alvo)}`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
    };
    const doHash = () => ir(location.hash.slice(1));
    const pedida = (e: Event) => ir((e as CustomEvent<string>).detail);
    doHash();
    window.addEventListener("hashchange", doHash);
    window.addEventListener("abrir-aba", pedida);
    return () => { window.removeEventListener("hashchange", doHash); window.removeEventListener("abrir-aba", pedida); };
  }, []);
  const vazia = (a: AbaPaisagem) => Boolean(a.faltou) || (!a.n && a.valor === undefined && !a.sempre);
  // Com resumos: três faixas. Sem resumos: só os blocos.
  const absorvidas = (resumos || []).flatMap((r) => r.abas || []);
  const consulta = resumos ? abas.filter((a) => CONSULTA.includes(a.id) && !a.faltou) : [];
  const trabalho = abas.filter((a) => !absorvidas.includes(a.id) && !consulta.includes(a));
  const cheias = trabalho.filter((a) => !vazia(a));
  const resto = trabalho.filter(vazia);
  const porId = (id: string) => abas.find((a) => a.id === id && !vazia(a));
  const num = (a: AbaPaisagem) => a.valor ?? (a.n || 0).toLocaleString("pt-BR");
  // Bloco cujo conteúdo cabe inteiro não precisa de "Ver todos".
  const [cabem, setCabem] = useState<string[]>([]);
  useEffect(() => {
    const medir = () => setCabem([...(caixa.current?.querySelectorAll<HTMLElement>(".pvc-b:not(.aberto) .pvc-c") || [])].filter((e) => e.scrollHeight <= e.clientHeight + 2).map((e) => e.dataset.id || ""));
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [abas]);
  const alternar = (id: string) => setAbertos((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  return (
    <div className="pvc" role="group" aria-label={rotulo} ref={caixa}>
      {resumos && <h2 className="pvc-fx">Fazer agora</h2>}
      {resumos && cheias.length === 0 && <p className="pvc-tb">Nada depende de você agora.</p>}
      <div className="pvc-grade">
        {[0, 1].map((col) => (
          <div key={col} className="pvc-col">
            {cheias.map((a, i) => {
              if (i % 2 !== col) return null;
              const fechado = fechados.includes(a.id);
              return (
                <section key={a.id} id={`ap-${a.id}`} style={{ order: i }} className={`pvc-b aberto cabe${fechado ? " pvc-fech" : ""}`} aria-label={a.titulo}>
                  <header className="pvc-h">
                    <h2>{curto(a.titulo)}</h2>
                    <span className="pvc-n tn">{num(a)}</span>
                    {a.alerta && <span className="pvc-al">{a.alerta}</span>}
                    <button type="button" className="pvc-seta" aria-expanded={!fechado} onClick={() => setFechados((l) => (fechado ? l.filter((x) => x !== a.id) : [...l, a.id]))}>
                      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      <span>{fechado ? "Abrir" : "Recolher"}</span>
                    </button>
                  </header>
                  <div className="ap-p pvc-c" data-id={a.id} hidden={fechado}>{a.conteudo}</div>
                </section>
              );
            })}
          </div>
        ))}
      </div>
      {resto.length > 0 && (
        <p className="pvc-tb">
          <b>Sem pendência agora:</b> {resto.map((a) => (a.faltou ? `${curto(a.titulo)} (não foi possível ler)` : curto(a.titulo))).join(" · ")}
        </p>
      )}
      {resumos && resumos.length > 0 && (
        <>
          <h2 className="pvc-fx">Acompanhar</h2>
          <div className="pvc-res">
            {resumos.map((r) => {
              const dentro = (r.abas || []).map(porId).filter((x): x is AbaPaisagem => Boolean(x));
              const aberto = abertos.includes(r.id);
              return (
                <section key={r.id} id={`ap-${r.id}`} className={`pvc-r${aberto ? " aberto" : ""}`} aria-label={r.titulo}>
                  <header className="pvc-h"><h2>{r.titulo}</h2>{r.alerta && <span className="pvc-al">{r.alerta}</span>}</header>
                  <ul>{r.linhas.map((l) => <li key={l}>{l}</li>)}</ul>
                  {aberto && dentro.map((a) => <div key={a.id} className="ap-p pvc-c pvc-dentro">{a.conteudo}</div>)}
                  <p className="pvc-ac">
                    <Link href={r.href} className="btn btn-linha btn-p">{r.abrir}</Link>
                    {dentro.length > 0 && <button type="button" className="pvc-ver" aria-expanded={aberto} onClick={() => alternar(r.id)}>{aberto ? "Recolher" : "Ver aqui"}</button>}
                  </p>
                </section>
              );
            })}
          </div>
        </>
      )}
      {consulta.length > 0 && (
        <>
          <h2 className="pvc-fx">Consultar</h2>
          <div className="pvc-cons">
            {consulta.map((a) => {
              const aberto = abertos.includes(a.id);
              return (
                <section key={a.id} id={`ap-${a.id}`} className={`pvc-k${aberto ? " aberto" : ""}`} aria-label={a.titulo}>
                  <button type="button" className="pvc-kb" aria-expanded={aberto} onClick={() => alternar(a.id)}>
                    <b>{curto(a.titulo)}</b>
                    <span>{a.resumo}</span>
                    {a.alerta && <span className="pvc-al">{a.alerta}</span>}
                    <i className="tn">{num(a)}</i>
                  </button>
                  {aberto && <div className="ap-p pvc-c pvc-dentro">{a.conteudo}</div>}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
