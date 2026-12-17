"use client";

import { useEffect, useMemo, useState } from "react";
import { LinhaProv } from "./LinhaProv";
import type { ProvView } from "./Providencias";
import { Vazio } from "./Vazio";
import { encerrada, filtrarProv, FILTRO_VAZIO, opcoesProv, temFiltro, type FiltroProv } from "@/lib/filtroProv";

const SITS: [FiltroProv["sit"], string][] = [["", "Todas"], ["abertas", "A fazer"], ["conferir", "Para conferir"], ["encerradas", "Finalizadas e canceladas"]];
const LOTE = 30;

/**
 * Busca e filtros de Providências (16/12/2026). Sem busca, mostra a página de sempre (children); com busca, uma lista
 * só com os resultados, inclusive os encerrados. Procura apenas no que a pessoa já podia ver.
 */
export function BuscaProvidencias({ itens, hoje, eventos, euNome, magistrado, leitor, meusSetores, equipe, children }: {
  itens: ProvView[]; hoje: string; eventos: { id: string; nome: string }[]; euNome: string; magistrado: boolean; leitor: boolean;
  meusSetores: string[]; equipe: string[]; children: React.ReactNode;
}) {
  const [f, setF] = useState<FiltroProv>(FILTRO_VAZIO);
  const [aberto, setAberto] = useState(false);
  const [limite, setLimite] = useState(LOTE);
  // "Abrir a tarefa" da máxima urgência: com busca ou filtro ligado, as abas não estão na tela; limpa para elas voltarem.
  useEffect(() => {
    const limpar = () => { setF(FILTRO_VAZIO); setLimite(LOTE); };
    window.addEventListener("abrir-aba", limpar);
    return () => window.removeEventListener("abrir-aba", limpar);
  }, []);
  const op = useMemo(() => opcoesProv(itens), [itens]);
  const nomeEv = useMemo(() => new Map(eventos.map((e) => [e.id, e.nome])), [eventos]);
  const ativo = temFiltro(f);
  const res = useMemo(() => (ativo ? filtrarProv(itens, f, hoje) : []), [ativo, itens, f, hoje]);
  const mudar = (m: Partial<FiltroProv>) => { setF((a) => ({ ...a, ...m })); setLimite(LOTE); };
  const nFiltros = [f.sit, f.quem, f.sistema, f.so].filter(Boolean).length;
  const nEnc = res.filter(encerrada).length;

  return (
    <>
      <div className="pb" role="search">
        <div className="pb-linha">
          <label className="pb-campo">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg>
            <span className="sr-only">Buscar providência</span>
            <input id="busca-prov" type="search" autoComplete="off" placeholder="Processo, pessoa, assunto…" value={f.q} onChange={(e) => mudar({ q: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") mudar({ q: "" }); }} />
          </label>
          <button type="button" className="btn btn-linha pb-filtros" aria-expanded={aberto} aria-controls="pb-painel" onClick={() => setAberto((v) => !v)}>
            Filtros{nFiltros > 0 && <b className="tn">{nFiltros}</b>}
          </button>
        </div>
        {aberto && (
          <div className="pb-painel" id="pb-painel">
            <div className="pb-grupo" role="group" aria-label="Situação">
              {SITS.map(([k, t]) => <button key={t} type="button" className={`pv-chip ${f.sit === k ? "ativa" : ""}`} aria-pressed={f.sit === k} onClick={() => mudar({ sit: k, ...(k === "conferir" || k === "encerradas" ? { so: "" } : {}) })}>{t}</button>)}
            </div>
            <div className="pb-sel">
              <label>Pessoa ou setor
                <select className="ent" value={f.quem} onChange={(e) => mudar({ quem: e.target.value })}>
                  <option value="">Qualquer um</option>
                  {op.setores.length > 0 && <optgroup label="Setores">{op.setores.map((s) => <option key={s} value={`Setor: ${s}`}>{s}</option>)}</optgroup>}
                  <optgroup label="Pessoas">{op.pessoas.map((s) => <option key={s} value={s}>{s}</option>)}</optgroup>
                </select>
              </label>
              <label>Sistema
                <select className="ent" value={f.sistema} onChange={(e) => mudar({ sistema: e.target.value })}>
                  <option value="">Qualquer um</option>
                  {op.sistemas.map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
            </div>
            <div className="pb-grupo" role="group" aria-label="Só as que">
              {([["maxima", "Máxima urgência"], ["urgentes", "Só urgentes"], ["vencidas", "Só com prazo vencido"]] as const).map(([k, t]) => (
                <button key={k} type="button" className={`pv-chip ${k === "maxima" ? "mx " : ""}${f.so === k ? "ativa" : ""}`} aria-pressed={f.so === k} onClick={() => mudar({ so: f.so === k ? "" : k, ...(f.sit === "conferir" || f.sit === "encerradas" ? { sit: "" as const } : {}) })}>{t}</button>
              ))}
            </div>
          </div>
        )}
        {ativo && (
          <p className="pb-conta" aria-live="polite">
            <span><b className="tn">{res.length}</b> {res.length === 1 ? "providência encontrada" : "providências encontradas"}{nEnc > 0 && nEnc < res.length ? ` · ${nEnc} já encerrada${nEnc > 1 ? "s" : ""}` : ""}</span>
            <button type="button" className="btn-texto" onClick={() => { setF(FILTRO_VAZIO); setLimite(LOTE); }}>Limpar</button>
          </p>
        )}
      </div>
      {ativo ? (
        res.length === 0 ? <Vazio tom="neutro">Nada encontrado. Confira o número ou tire algum filtro.</Vazio> : (
          <section className="pv-caixa" aria-label="Resultados da busca">
            <div>{res.slice(0, limite).map((p) => (
              <LinhaProv key={p.id} p={p} hoje={hoje} eventoNome={nomeEv.get(p.eventoId) || ""} euNome={euNome} magistrado={magistrado} equipe={equipe}
                podeMover={!leitor && !encerrada(p) && (magistrado || [p.para, p.responsavel, p.por].includes(euNome))}
                podeAssumir={!leitor && !encerrada(p) && p.situacao !== "cumprida" && Boolean(p.setorDestino) && !p.responsavel && meusSetores.includes(p.setorDestino)} />
            ))}</div>
            {res.length > limite && <button type="button" className="btn-texto pb-mais" onClick={() => setLimite((n) => n + LOTE)}>Mostrar mais {Math.min(LOTE, res.length - limite)} de {res.length - limite}</button>}
          </section>
        )
      ) : children}
    </>
  );
}
