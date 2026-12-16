"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMinutos } from "@/components/AlertaMaxima";
import { horaDe, tempoTxt } from "@/lib/maxima";
import { apresentarTexto, nomeCurto } from "@/lib/texto";

/** O mínimo de cada tarefa para a janela do Início. */
export type Maxima = { id: string; limite: string; comando: string; descricao: string; para: string; responsavel: string; setorDestino: string; situacao: string };

function Primeira({ p }: { p: Maxima }) {
  const m = useMinutos(p.limite);
  const com = p.responsavel || p.para;
  const quem = com ? nomeCurto(com).split(" ")[0] : p.setorDestino;
  return (
    <>
      <span className="mxj-hora">Até as {horaDe(p.limite)}{m !== null && <> · <strong>{tempoTxt(m)}</strong></>}</span>
      <span className="mxj-oque">{p.comando || apresentarTexto(p.descricao)}, com {quem}{p.situacao === "andamento" ? ", em andamento" : com ? "" : " (ninguém assumiu)"}</span>
    </>
  );
}

/**
 * Janela "Máxima urgência" da primeira folha do Início (16/12/2026). O juiz e a assessoria veem sempre, mesmo sem nenhuma em aberto;
 * os demais, só quando há uma com eles. Acompanha, sem nova leitura, o que o aviso geral (components/MaximaUrgencia) lê a cada minuto.
 */
export function JanelaMaxima({ iniciais, sempre }: { iniciais: Maxima[] | null; sempre: boolean }) {
  const [itens, setItens] = useState(iniciais);
  useEffect(() => {
    const ouvir = (e: Event) => setItens((e as CustomEvent<Maxima[]>).detail);
    window.addEventListener("maximas", ouvir);
    return () => window.removeEventListener("maximas", ouvir);
  }, []);
  const n = itens?.length || 0;
  if (!n && !sempre) return null;
  return (
    <Link href={n ? "/providencias#maxima" : "/providencias"} className={`rh-card rh-mx${n ? " tem" : ""}`}>
      <small>{n > 0 && <i className="rh-crit-p" aria-hidden="true" />}Máxima urgência</small>
      <b className="tn">{itens ? n : "–"}</b>
      {n ? <Primeira key={itens![0].id + itens![0].limite} p={itens![0]} /> : <span>{itens ? "nenhuma em aberto" : "não foi possível ler agora"}</span>}
      <em>{n > 1 ? `Ver as ${n} →` : n ? "Abrir a tarefa →" : "Ver providências →"}</em>
    </Link>
  );
}
