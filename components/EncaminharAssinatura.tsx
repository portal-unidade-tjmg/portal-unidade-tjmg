"use client";
import { startTransition, useActionState, useEffect, useState } from "react";
import { encaminharAssinatura, opcoesAssinatura, type EstadoProv } from "@/app/(portal)/providencias/acao";
import { atoSugerido, comandoDeMinuta, jaEncaminhada, semIcone, type DadosAssinatura } from "@/lib/assinatura-prov";
import type { ProvView } from "./Providencias";

type Opcoes = Awaited<ReturnType<typeof opcoesAssinatura>>;

function useOpcoes(ligado: boolean) {
  const [op, setOp] = useState<Opcoes | null>(null);
  useEffect(() => {
    if (!ligado || op) return;
    let vivo = true;
    opcoesAssinatura().then((o) => { if (vivo) setOp(o); }).catch(() => {});
    return () => { vivo = false; };
  }, [ligado, op]);
  return op;
}

function Lista({ nome, rot, opcoes, valor, rotulo = (s) => s, vazio = "Escolha" }: { nome: string; rot: React.ReactNode; opcoes: string[]; valor?: string; rotulo?: (s: string) => string; vazio?: string }) {
  return (
    <label className="campo">
      <span className="rot">{rot}</span>
      <select name={nome} className="ent" defaultValue={valor && opcoes.includes(valor) ? valor : ""}>
        <option value="">{vazio}</option>
        {opcoes.map((o) => <option key={o} value={o}>{rotulo(o)}</option>)}
      </select>
    </label>
  );
}

const Caminho = ({ valor }: { valor?: string }) => (
  <label className="campo">
    <span className="rot">Encaminhar para</span>
    <select name="assinDestino" className="ent" defaultValue={valor || "juiz"}>
      <option value="juiz">Assinatura do juiz</option>
      <option value="conferencia">Conferência da Chefe de Secretaria, antes</option>
    </select>
  </label>
);

/** No formulário da providência: "depois de pronta, vai para a assinatura" e os dados que já se sabem. */
export function CamposAssinatura({ comando, inicial }: { comando: string; inicial?: DadosAssinatura | null }) {
  const [escolha, setEscolha] = useState<boolean | null>(inicial ? true : null);
  const ligado = escolha ?? comandoDeMinuta(comando);
  const op = useOpcoes(ligado);
  return (
    <div className="comp-inteiro prov-assin-campos">
      <label className="campo prov-urg">
        <input type="checkbox" name="assinar" value="1" checked={ligado} onChange={(e) => setEscolha(e.target.checked)} />
        <span>Depois de pronta, vai para a assinatura do juiz</span>
      </label>
      {ligado && !op && <p className="sub">Carregando as opções…</p>}
      {ligado && op && (
        <div className="prov-assin-grade" key={comando}>
          <Lista nome="assinAto" rot="Tipo de ato" opcoes={op.atos} valor={inicial?.ato || atoSugerido(comando, op.atos)} vazio="Quem cumprir escolhe" />
          <Lista nome="assinUrgencia" rot="Urgência da assinatura" opcoes={op.urgencias} valor={inicial?.urgencia} rotulo={semIcone} vazio="Quem cumprir escolhe" />
          <Caminho valor={inicial?.destino} />
          <p className="muted comp-dica">Com o ato, a urgência, o processo e a justiça preenchidos, quem elaborar encaminha com um só botão.</p>
        </div>
      )}
    </div>
  );
}

/** No cartão: um botão se o pedido já traz tudo; se não, a janela só com o que falta. */
export function EncaminharAssinatura({ p }: { p: ProvView }) {
  const [estado, acao, enviando] = useActionState<EstadoProv, FormData>(encaminharAssinatura, {});
  const [aberto, setAberto] = useState(false);
  const [tudo, setTudo] = useState(false);
  const op = useOpcoes(aberto);
  const a = p.assinatura;
  const ja = jaEncaminhada(p);
  const completo = Boolean(a?.ato && a.urgencia && p.processo && p.sistema);
  const enviar = (f: FormData) => { f.set("id", p.id); startTransition(() => acao(f)); };
  if (estado.ok) return <p className="comp-msg"><span className="ok">{estado.msg}</span></p>;

  const falta = (k: "ato" | "urgencia" | "sistema" | "processo") => {
    if (tudo || ja) return true;
    if (k === "processo") return !p.processo;
    if (k === "sistema") return !p.sistema || !op?.sistemas.includes(p.sistema);
    return !a?.[k] || !(k === "ato" ? op?.atos : op?.urgencias)?.includes(a[k]);
  };
  const sabido = [a?.ato, a?.urgencia && semIcone(a.urgencia), p.sistema, p.processo, a ? (a.destino === "conferencia" ? "conferência da chefia" : "direto ao juiz") : ""].filter(Boolean).join(" · ");
  const pronta = p.situacao !== "cumprida";
  return (
    <div className="prov-assin">
      <div className="prov-assin-topo">
        {ja ? (
          <>
            <span className="comp-sit s-concluido">Encaminhada para assinatura</span>
            <button type="button" className="btn-texto" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}>Encaminhar de novo</button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-principal btn-p" disabled={enviando} aria-expanded={completo ? undefined : aberto}
              onClick={() => { if (completo && !aberto) enviar(new FormData()); else setAberto((v) => !v); }}>
              {enviando ? "Enviando…" : pronta ? "Pronta: encaminhar para assinatura" : "Encaminhar para assinatura"}
            </button>
            {completo && <button type="button" className="btn-texto" disabled={enviando} onClick={() => { setTudo(true); setAberto(true); }}>Alterar antes</button>}
            {!pronta && !aberto && (
              <button type="button" className="btn-texto" disabled={enviando} onClick={() => { const f = new FormData(); f.set("porFora", "1"); enviar(f); }}>Já está na fila de assinaturas</button>
            )}
          </>
        )}
        {sabido && <span className="muted tn">{sabido}</span>}
      </div>
      {aberto && !op && <p className="sub">Carregando as opções…</p>}
      {aberto && op && (
        <form className="prov-assin-grade" key={`${tudo}`} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (ja) f.set("denovo", "1"); enviar(f); }}>
          {falta("ato") && <Lista nome="assinAto" rot="Tipo de ato" opcoes={op.atos} valor={a?.ato || atoSugerido(`${p.comando} ${p.descricao}`, op.atos)} />}
          {falta("urgencia") && <Lista nome="assinUrgencia" rot="Urgência" opcoes={op.urgencias} valor={a?.urgencia} rotulo={semIcone} />}
          {falta("sistema") && <Lista nome="sistema" rot="Sistema" opcoes={op.sistemas} valor={p.sistema} />}
          {falta("processo") && (
            <label className="campo"><span className="rot">Número do processo</span><input name="processo" className="ent proc-ent" maxLength={60} defaultValue={p.processo} placeholder="0000000-00.0000.8.13.0000" /></label>
          )}
          {(!a || tudo || ja) && <Caminho valor={a?.destino} />}
          <label className="campo"><span className="rot">Observação <span className="opc">opcional</span></span><input name="obs" className="ent" maxLength={300} placeholder="Ex.: audiência amanhã às 9h" /></label>
          <div className="prov-assin-fim">
            <button type="submit" className="btn btn-principal btn-p" disabled={enviando}>{enviando ? "Enviando…" : "Encaminhar"}</button>
            <button type="button" className="btn-texto" onClick={() => { setAberto(false); setTudo(false); }}>Fechar</button>
          </div>
        </form>
      )}
      {estado.erro && <p className="comp-msg" role="alert"><span className="erro">{estado.erro}</span></p>}
    </div>
  );
}
