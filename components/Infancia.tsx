"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { cadastrarAgente, moverRede, type EstadoInfancia } from "@/app/(portal)/infancia/acao";
import { ORGAOS, VERBO_REDE, type Agente, type Comunicacao, type OpRede } from "@/lib/rede-tipos";
import { recado } from "./Recado";

export type RedeView = Omit<Comunicacao, "email">;
const FEITO: Partial<Record<OpRede, string>> = {
  gabinete: "Enviada ao gabinete.", secretaria: "Ficou com a Secretaria.", ciencia: "Encerrada como ciência.", devolver: "Devolvida. O agente recebe um e-mail.", encerrar: "Concluída.", voltar: "De volta para conferir.",
};
const SEM_CONEXAO: EstadoInfancia = { erro: "Não salvou: sem conexão com o portal. Tente de novo." };

export function ItemRede({ c }: { c: RedeView }) {
  const [estado, acao, salvando] = useActionState<EstadoInfancia, FormData>(async (antes, f) => {
    const r = await moverRede(antes, f).catch(() => SEM_CONEXAO);
    if (r.ok) recado(FEITO[f.get("op") as OpRede] || "Registrado.");
    return r;
  }, {});
  const ir = (op: OpRede) => { const f = new FormData(); f.set("id", c.id); f.set("op", op); startTransition(() => acao(f)); };
  const B = ({ op, classe = "btn btn-linha btn-p", children }: { op: OpRede; classe?: string; children: React.ReactNode }) => <button type="button" className={classe} disabled={salvando} onClick={() => ir(op)}>{children}</button>;
  return (
    <article className="bn">
      <div className="pl-etqs">{c.alerta && c.sit === "nova" && <span className="pl-etq urg">Alerta</span>}<span className="pl-etq">{c.orgao}</span><span className="pl-etq tn">avisado em {c.em}</span></div>
      <h3 className="rd-t">{c.tipo}</h3>
      <div className="bn-proc">{c.processo}</div>
      <div className="pl-meta"><span>documento {c.doc}</span><span>juntado em {c.juntada.split("-").reverse().join("/")}</span><span>por <b>{c.por}</b></span>{c.sit === "ciencia" && <span>só ciência</span>}</div>
      <div className="comp-acoes">
        {c.sit === "nova" ? <>
          <B op="gabinete" classe="btn btn-principal btn-p">Conferi: ao gabinete</B>
          <B op="secretaria">Conferi: Secretaria cumpre</B>
          <B op="ciencia">Conferi: só ciência</B>
          <B op="devolver" classe="btn-texto">Não localizei nos autos</B>
        </> : <>
          {(c.sit === "gabinete" || c.sit === "secretaria") && <B op="encerrar" classe="btn btn-principal btn-p">Concluída</B>}
          <B op="voltar" classe="btn-texto">Voltar para conferir</B>
        </>}
        <span aria-live="polite" className="comp-msg-in">{salvando ? "Salvando…" : estado.erro ? <span className="erro">{estado.erro}</span> : null}</span>
      </div>
      <details className="prov-hist"><summary>Histórico ({c.historico.length})</summary><ol>{c.historico.map((h, i) => <li key={i}><span className="tn muted">{h.em}</span> <b>{h.por}</b> {VERBO_REDE[h.mov] || h.mov}</li>)}</ol></details>
    </article>
  );
}

/** Cadastro dos agentes: lista própria da Rede, que não dá acesso a nenhuma página da equipe. */
export function AgentesRede({ agentes }: { agentes: Agente[] }) {
  const form = useRef<HTMLFormElement>(null);
  const [aberto, setAberto] = useState(false), [retirar, setRetirar] = useState("");
  const [estado, acao, salvando] = useActionState<EstadoInfancia, FormData>(async (antes, f) => {
    const inclui = f.get("op") === "incluirAgente";
    const r = await cadastrarAgente(antes, f).catch(() => SEM_CONEXAO);
    if (r.ok) { recado(inclui ? "Agente incluído. Já pode entrar." : "Agente retirado. Não entra mais."); setRetirar(""); if (inclui) setAberto(false); }
    return r;
  }, {});
  const tirar = (a: Agente) => { const f = new FormData(); f.set("op", "retirarAgente"); f.set("email", a.email); startTransition(() => acao(f)); };
  return (
    <section className="rd-cx" aria-labelledby="t-agentes">
      <div className="rd-cab">
        <div><h2 id="t-agentes">Quem pode comunicar</h2><p className="muted">Só entra o e-mail cadastrado aqui. O agente não vê nenhuma página da equipe.</p></div>
        <button type="button" className="btn btn-linha" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>{aberto ? "Fechar" : "Incluir agente"}</button>
      </div>
      {aberto && (
        <form className="bn-form" ref={form} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => acao(f)); }}>
          <input type="hidden" name="op" value="incluirAgente" />
          <label><span>Nome</span><input name="nome" className="ent" required minLength={3} maxLength={120} autoComplete="off" /></label>
          <label><span>E-mail da conta Google</span><input name="email" type="email" className="ent" required maxLength={120} autoComplete="off" /></label>
          <label><span>Órgão</span><select name="orgao" className="ent" required defaultValue=""><option value="" disabled>Escolha</option>{ORGAOS.map((o) => <option key={o}>{o}</option>)}</select></label>
          <button type="submit" className="btn btn-principal btn-p" disabled={salvando}>Incluir</button>
        </form>
      )}
      <p aria-live="polite" className="rd-msg">{salvando ? "Salvando…" : estado.erro ? <span className="erro">{estado.erro}</span> : null}</p>
      {!agentes.length ? <p className="muted">Nenhum agente cadastrado ainda.</p> : (
        <ul className="rd-ag">
          {agentes.map((a) => (
            <li key={a.email}>
              <span><b>{a.nome}</b><small>{a.orgao} · {a.email}</small></span>
              {retirar === a.email
                ? <span className="rd-conf"><button type="button" className="btn-texto perigo" disabled={salvando} onClick={() => tirar(a)}>Confirmar retirada</button><button type="button" className="btn-texto" onClick={() => setRetirar("")}>Manter</button></span>
                : <button type="button" className="btn-texto" aria-label={`Retirar ${a.nome}`} onClick={() => setRetirar(a.email)}>Retirar</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
