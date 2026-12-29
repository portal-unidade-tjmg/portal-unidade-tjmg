"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { lancar, type EstadoPlantao } from "../acao";
import type { ListasPlantao } from "@/lib/plantao-expedientes";

const mascara = (s: string) => {
  const d = s.replace(/\D/g, "").slice(0, 20), p = [d.slice(0, 7), d.slice(7, 9), d.slice(9, 13), d.slice(13, 14), d.slice(14, 16), d.slice(16)];
  return p.reduce((r, x, i) => (x ? r + (i === 0 ? "" : i === 1 ? "-" : ".") + x : r), "");
};

/** Fora do formulário de propósito: definido lá dentro, seria recriado a cada tecla e apagaria as escolhas. */
function Campo({ nome, rotulo, opcoes, padrao }: { nome: keyof ListasPlantao; rotulo: string; opcoes: string[]; padrao?: string }) {
  return (
    <label className="pl-campo">
      <span>{rotulo}</span>
      {opcoes.length ? (
        <select key={padrao || ""} name={nome} required defaultValue={padrao && opcoes.includes(padrao) ? padrao : ""}>
          <option value="" disabled>Escolha</option>
          {opcoes.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : <input name={nome} required maxLength={120} defaultValue={padrao || ""} />}
    </label>
  );
}

export function FormPlantao({ listas, hoje, comarca, euServidor, euMagistrado }: { listas: ListasPlantao; hoje: string; comarca: string; euServidor: string; euMagistrado: string }) {
  const [vez, setVez] = useState(0);
  return <Form key={vez} listas={listas} hoje={hoje} comarca={comarca} euServidor={euServidor} euMagistrado={euMagistrado} outro={() => setVez((v) => v + 1)} />;
}

function Form({ listas, hoje, comarca, euServidor, euMagistrado, outro }: { listas: ListasPlantao; hoje: string; comarca: string; euServidor: string; euMagistrado: string; outro: () => void }) {
  const [estado, acao, enviando] = useActionState<EstadoPlantao, FormData>(
    (a, f) => lancar(a, f).catch((): EstadoPlantao => ({ erro: "Não enviou: sem conexão com o portal. Tente de novo." })), {});
  const [proc, setProc] = useState("");
  const v = estado.valores || {}; // o que já tinha sido preenchido, quando o envio voltou com erro
  if (estado.ok) {
    return (
      <section className="pl-form pl-feito" aria-live="polite">
        <h2>Expediente lançado na planilha</h2>
        <p>{estado.resumo}</p>
        <div className="pl-botoes">
          <button type="button" className="btn btn-principal" onClick={outro}>Lançar outro</button>
          <Link href="/plantao" className="btn btn-linha">Voltar ao plantão</Link>
        </div>
      </section>
    );
  }
  return (
    <form action={acao} className="pl-form">
      <div className="pl-grade">
        <label className="pl-campo">
          <span>Data de entrada</span>
          <input type="date" name="entrada" required defaultValue={v.entrada || hoje} max={hoje} />
        </label>
        <label className="pl-campo pl-largo">
          <span>Processo (20 dígitos do CNJ)</span>
          <input name="processo" required inputMode="numeric" autoComplete="off" placeholder="0000000-00.0000.0.00.0000" value={proc} onChange={(e) => setProc(mascara(e.target.value))} />
        </label>
        <Campo nome="urgencia" rotulo="Tipo de urgência" opcoes={listas.urgencia} padrao={v.urgencia} />
        <label className="pl-campo">
          <span>Comarca responsável</span>
          <input value={comarca} readOnly aria-describedby="pl-comarca-nota" />
          <small id="pl-comarca-nota">Pelo Portal, só {comarca}. Outras comarcas, direto na planilha.</small>
        </label>
        <Campo nome="magistrado" rotulo="Magistrado" opcoes={listas.magistrado} padrao={v.magistrado || euMagistrado} />
        <Campo nome="setor" rotulo="Setor que fará a próxima tarefa" opcoes={listas.setor} padrao={v.setor} />
        <Campo nome="servidor" rotulo="Servidor designado" opcoes={listas.servidor} padrao={v.servidor || euServidor} />
        <Campo nome="situacao" rotulo="Situação" opcoes={listas.situacao.filter((x) => !/^finalizad/i.test(x))} padrao={v.situacao || "Pendente"} />
        <Campo nome="sistema" rotulo="Sistema" opcoes={listas.sistema} padrao={v.sistema} />
        <label className="pl-campo pl-inteiro">
          <span>Observação da equipe (opcional)</span>
          <textarea name="obs" rows={2} maxLength={500} defaultValue={v.obs} placeholder="O que falta fazer. Sem dados pessoais desnecessários." />
        </label>
        {estado.repetido && (
          <label className="pl-campo pl-inteiro pl-marca">
            <input type="checkbox" name="outroPedido" value="sim" /> É outro pedido no mesmo processo: criar nova linha mesmo assim
          </label>
        )}
      </div>
      {estado.erro && <p className="pl-erro" role="alert">{estado.erro}</p>}
      <div className="pl-botoes">
        <button type="submit" className="btn btn-principal" disabled={enviando}>{enviando ? "Lançando…" : "Lançar na planilha"}</button>
        <Link href="/plantao" className="btn btn-linha">Cancelar</Link>
      </div>
    </form>
  );
}
