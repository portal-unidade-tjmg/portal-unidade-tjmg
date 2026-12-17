"use client";

import { useState } from "react";
import { IconeGoogle, IconeSeta } from "@/components/icones";

/**
 * Entrada do portal (prévia aprovada em 13/12/2026): a pessoa escolhe o painel — Equipe da unidade, Advocacia ou, se a unidade ligar, Infância e Juventude — e
 * continua com a conta Google. Um botão só: a equipe vai ao login da equipe; a advocacia, ao login do Painel do
 * Advogado (qualquer advogado entra, sem cadastro).
 */
export function FormEntrada({ equipe, advocacia, rede, erro, ativo }: { equipe: () => Promise<void>; advocacia: () => Promise<void>; rede?: () => Promise<void>; erro: string | null; ativo: boolean }) {
  const [quem, setQuem] = useState<"equipe" | "adv" | "rede">("equipe");
  return (
    <form className="entr-form" action={quem === "adv" ? advocacia : quem === "rede" && rede ? rede : equipe}>
      <fieldset className="entr-quem entr-in" style={{ ["--d" as string]: "400ms" }}>
        <legend>Entrar como</legend>
        <label className="entr-porta">
          <input type="radio" name="quem" value="equipe" checked={quem === "equipe"} onChange={() => setQuem("equipe")} />
          <span className="entr-bola" aria-hidden="true" />
          <span><b>Equipe da unidade</b><small>Magistrado, servidores e estagiários</small></span>
        </label>
        <label className="entr-porta">
          <input type="radio" name="quem" value="adv" checked={quem === "adv"} onChange={() => setQuem("adv")} />
          <span className="entr-bola" aria-hidden="true" />
          <span><b>Advocacia</b><small>Advogados e advogadas com processo na unidade</small></span>
        </label>
        {rede && (
          <label className="entr-porta">
            <input type="radio" name="quem" value="rede" checked={quem === "rede"} onChange={() => setQuem("rede")} />
            <span className="entr-bola" aria-hidden="true" />
            <span><b>Infância e Juventude</b><small>Rede de proteção: avise que uma peça foi juntada aos autos</small></span>
          </label>
        )}
      </fieldset>
      {erro && quem === "equipe" && <div className="erro" role="alert">{erro}</div>}
      <button className="entr-btn entr-in" style={{ ["--d" as string]: "500ms" }} type="submit" disabled={!ativo}>
        <span className="entr-g"><IconeGoogle /></span>
        <span className="entr-t">Continuar com Google</span>
        <i aria-hidden="true"><IconeSeta size={16} /></i>
      </button>
      {quem !== "adv" && (
        <p className="entr-nota entr-in" style={{ ["--d" as string]: "600ms" }}>{quem === "rede" ? "Entra quem o Juízo cadastrou. O órgão informa à Secretaria quem são os seus agentes." : "A equipe entra com o e-mail cadastrado. Sem acesso? Peça ao gabinete para incluí-lo."}</p>
      )}
    </form>
  );
}
