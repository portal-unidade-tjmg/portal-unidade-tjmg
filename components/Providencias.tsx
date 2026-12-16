"use client";
import { apresentarProcesso, apresentarTexto } from "@/lib/texto";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { vaiParaAssinatura, type DadosAssinatura } from "@/lib/assinatura-prov";
import { CamposAssinatura, EncaminharAssinatura } from "./EncaminharAssinatura";
import { recado } from "@/components/Recado";
import { EtiquetaMaxima } from "./AlertaMaxima";
import { agoraBR, horaDe } from "@/lib/maxima";
import { interagirProvidencia, mudarProvidencia, pedirProvidencia, type EstadoProv } from "@/app/(portal)/providencias/acao";

export const ORIGENS = ["Despacho com advogado", "Audiência", "Análise de processo", "Outro"];
const SISTEMAS_PROV = ["eproc", "PJe", "SEEU", "SEI", "BNMP", "Depox"]; // os mesmos do pedido de assinatura

export type ProvView = {
  id: string;
  em: string;
  por: string;
  para: string;
  processo: string;
  origem: string;
  descricao: string;
  prazo: string;
  urgente: boolean;
  /** Máxima urgência: horário-limite "aaaa-mm-ddThh:mm" (lib/maxima). */
  limite: string;
  situacao: "pendente" | "andamento" | "aguardando" | "cumprida" | "ajuste" | "finalizada" | "cancelada";
  resposta: string;
  alteradoPor: string;
  alteradoEm: string;
  setorDestino: string;
  responsavel: string;
  comando: string;
  eventoId: string;
  sistema: string;
  apoios: string[];
  assinatura: DadosAssinatura | null;
  historico: { em: string; por: string; situacao: string; nota: string }[];
};

const SIT: Record<string, string> = {
  pendente: "Pendente",
  andamento: "Em andamento",
  aguardando: "Aguardando terceiro",
  cumprida: "Cumprida – aguardando conferência",
  ajuste: "Reaberta para ajuste",
  finalizada: "Finalizada",
  cancelada: "Cancelada",
};
const COR: Record<string, string> = { pendente: "pendente", andamento: "publicado", aguardando: "pendente", cumprida: "concluido", ajuste: "atrasado", finalizada: "concluido", cancelada: "cancelado" };
const VERBO: Record<string, string> = {
  pendente: "pediu",
  andamento: "marcou em andamento",
  aguardando: "marcou aguardando terceiro",
  cumprida: "marcou como cumprida",
  ajuste: "reabriu para ajuste",
  finalizada: "finalizou",
  cancelada: "cancelou",
  editada: "editou o pedido",
  assumida: "assumiu",
  "comentário": "comentou",
  devolvida: "devolveu ao setor",
  "atribuída": "atribuiu a",
  apoio: "vinculou como apoio",
};
const br = (ymd: string) => (ymd ? ymd.split("-").reverse().join("/") : "");

export function FormProvidencia({ equipe, setores = [], juizes = [], comandos = [], eventos = [], inicial, aoSalvar, sugestao, eventoFixo = "" }: { equipe: string[]; setores?: string[]; juizes?: string[]; comandos?: string[]; eventos?: { id: string; nome: string }[]; inicial?: ProvView; aoSalvar?: () => void; sugestao?: { para?: string; processo?: string; origem?: string; descricao?: string; prazo?: string }; eventoFixo?: string }) {
  const [estado, acao, enviando] = useActionState<EstadoProv, FormData>(pedirProvidencia, {});
  const form = useRef<HTMLFormElement>(null);
  const ultimo = useRef(0);
  const [ultimoPara, setUltimoPara] = useState("");
  const [destino, setDestino] = useState<"servidor" | "setor">("servidor");
  const [comando, setComando] = useState("");
  const [urg, setUrg] = useState(inicial?.limite ? "maxima" : inicial?.urgente ? "urgente" : "");
  const [hora, setHora] = useState(inicial?.limite ? horaDe(inicial.limite) : "");
  const [eventoSel, setEventoSel] = useState(eventoFixo);
  const setorFixo = inicial?.setorDestino || ""; // na edição, o setor de destino não muda
  const paraSetor = Boolean(setorFixo) || !inicial && setores.length > 0 && destino === "setor";
  useEffect(() => {
    if (estado.ok && estado.vez && estado.vez !== ultimo.current) {
      ultimo.current = estado.vez;
      if (!inicial) { form.current?.reset(); setUrg(""); }
      aoSalvar?.();
    }
  }, [estado, inicial, aoSalvar]);
  const i = inicial;
  const sg = inicial ? undefined : sugestao;
  return (
    <form
      ref={form}
      className="comp-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setUltimoPara(String(f.get("para") || f.get("setor") || ""));
        startTransition(() => acao(f));
      }}
    >
      {i && <input type="hidden" name="id" value={i.id} />}
      {!i && setores.length > 0 && (
        <div className="campo">
          <span className="rot">Destino</span>
          <div className="prov-urg" style={{ display: "flex", gap: 16 }}>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input type="radio" name="tipo-destino" checked={destino === "servidor"} onChange={() => setDestino("servidor")} />
              <span>Uma pessoa</span>
            </label>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input type="radio" name="tipo-destino" checked={destino === "setor"} onChange={() => setDestino("setor")} />
              <span>Um setor inteiro</span>
            </label>
          </div>
        </div>
      )}
      {setorFixo ? (
        <div className="campo">
          <span className="rot">Para o setor</span>
          <input type="hidden" name="setor" value={setorFixo} />
          <b>{setorFixo}</b>
        </div>
      ) : paraSetor ? (
        <label className="campo">
          <span className="rot">Para o setor</span>
          <select name="setor" className="ent" defaultValue="" required>
            <option value="" disabled>Escolha o setor</option>
            {setores.map((s) => <option key={s} value={s}>{s === "Juiz" ? "Juiz (qualquer juiz da unidade)" : s}</option>)}
          </select>
        </label>
      ) : (
        <label className="campo">
          <span className="rot">Para quem</span>
          <select name="para" className="ent" defaultValue={i?.para || sg?.para || ""} required>
            <option value="" disabled>Escolha o destinatário</option>
            {/* Na edição, quem já é o destinatário (ex.: o juiz) fica na lista mesmo fora da equipe. */}
            {i?.para && !equipe.includes(i.para) && !juizes.includes(i.para) && <option>{i.para}</option>}
            {juizes.length > 0 ? (
              <>
                <optgroup label={juizes.length === 1 ? "Juiz" : "Juízes"}>{juizes.filter((n) => !equipe.includes(n)).map((n) => <option key={n}>{n}</option>)}</optgroup>
                <optgroup label="Servidores">{equipe.map((n) => <option key={n}>{n}</option>)}</optgroup>
              </>
            ) : (
              equipe.map((n) => <option key={n}>{n}</option>)
            )}
          </select>
        </label>
      )}
      {!paraSetor && (
        <label className="campo">
          <span className="rot">Apoios <span className="opc">opcional — veem tudo e comentam; a conclusão é de quem está em "Para quem"</span></span>
          <select name="apoios" multiple size={4} className="ent ent-multi" defaultValue={i?.apoios ?? []}>
            {equipe.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      )}
      {!i && comandos.length > 0 && (
        <div className="campo comp-inteiro">
          <span className="rot">O que fazer</span>
          <input type="hidden" name="comando" value={comando} />
          <div className="pv-pills" role="radiogroup" aria-label="Comando">
            {comandos.map((c) => (
              <button key={c} type="button" className={`pv-pill ${comando === c ? "ativa" : ""}`} aria-pressed={comando === c} onClick={() => setComando((v) => (v === c ? "" : c))}>{c}</button>
            ))}
            <button type="button" className={`pv-pill ${comando === "" ? "ativa" : ""}`} aria-pressed={comando === ""} onClick={() => setComando("")}>Outro</button>
          </div>
        </div>
      )}
      <CamposAssinatura comando={i ? i.comando : comando} inicial={i ? i.assinatura : undefined} />
      <label className="campo">
        <span className="rot">Processo <span className="opc">opcional</span></span>
        <input name="processo" className="ent proc-ent" inputMode="numeric" maxLength={40} defaultValue={i?.processo ?? sg?.processo} placeholder="0000000-00.0000.8.13.0000" />
      </label>
      <label className="campo">
        <span className="rot">Em qual justiça está <span className="opc">opcional</span></span>
        <select name="sistema" className="ent" defaultValue={i?.sistema || ""}>
          <option value="">—</option>
          {SISTEMAS_PROV.map((x) => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="campo">
        <span className="rot">Origem <span className="opc">opcional</span></span>
        <select name="origem" className="ent" defaultValue={i?.origem || sg?.origem || ""}>
          <option value="">—</option>
          {ORIGENS.map((o) => <option key={o}>{o}</option>)}
        </select>
      </label>
      {!i && (
        <label className="campo">
          <span className="rot">Evento <span className="opc">opcional</span></span>
          <select name="evento" className="ent" value={eventoSel} onChange={(e) => setEventoSel(e.target.value)}>
            <option value="">— sem evento</option>
            {eventos.map((ev) => <option key={ev.id} value={ev.id}>{ev.nome}</option>)}
            <option value="novo">+ criar evento…</option>
          </select>
        </label>
      )}
      {!i && eventoSel === "novo" && (
        <>
          <label className="campo">
            <span className="rot">Nome do evento</span>
            <input name="eventoNome" className="ent" maxLength={80} required placeholder="Ex.: Júri 15/12" />
          </label>
          <label className="campo">
            <span className="rot">Data do evento <span className="opc">opcional</span></span>
            <input type="date" name="eventoData" className="ent" />
          </label>
          <label className="campo prov-urg">
            <input type="checkbox" name="eventoGrande" value="1" />
            <span>Grande evento (vira botão no topo da mesa)</span>
          </label>
        </>
      )}
      <label className="campo comp-inteiro">
        <span className="rot">Providência</span>
        <textarea name="descricao" className="ent" rows={3} maxLength={2000} required defaultValue={i?.descricao ?? sg?.descricao}
          placeholder="Ex.: certificar se o ofício ao INSS foi respondido e, se não, reiterar com prazo de 10 dias." />
      </label>
      <label className="campo">
        <span className="rot">Prazo <span className="opc">opcional</span></span>
        <input type="date" name="prazo" className="ent" defaultValue={i?.prazo ?? sg?.prazo} />
      </label>
      <div className="campo comp-inteiro">
        <span className="rot">Urgência</span>
        <div className="ug" role="radiogroup" aria-label="Urgência">
          {[["", "Sem urgência"], ["urgente", "Urgente"], ["maxima", "Máxima urgência"]].map(([k, t]) => (
            <label key={k} className={k === "maxima" ? "mx" : undefined}><input type="radio" name="urgencia" value={k} checked={urg === k} onChange={() => { setUrg(k); if (k === "maxima" && !hora) setHora(agoraBR(60).hora); }} />{t}</label>
          ))}
        </div>
        {urg === "maxima" && (
          <div className="ug-hora">
            <label><span>Precisa estar pronta hoje até as</span><input type="time" name="limite" className="ent tn" required value={hora} onChange={(e) => setHora(e.target.value)} /></label>
            <span className="ug-at">{([[30, "30 min"], [60, "1 hora"], [120, "2 horas"]] as const).map(([k, t]) => <button key={k} type="button" onClick={() => setHora(agoraBR(k).hora)}>{t}</button>)}</span>
            {hora && hora <= agoraBR().hora && <p className="erro">Esse horário já passou. Escolha um horário ainda de hoje.</p>}
          </div>
        )}
        {urg === "maxima" && <p className="ug-nota">{paraSetor ? "Todos do setor, o juiz e a assessoria verão" : "A pessoa, os apoios, o juiz e a assessoria verão"} um aviso que ocupa a tela, em qualquer página do portal, e só sai com uma resposta, com a contagem regressiva até o horário-limite. O e-mail vai na hora.</p>}
      </div>
      <div className="comp-inteiro comp-enviar">
        <button type="submit" className="btn btn-principal" disabled={enviando}>{enviando ? "Enviando…" : i ? "Salvar alterações" : "Pedir providência"}</button>
        <span className="muted comp-dica">
          {setorFixo
            ? "O setor recebe um e-mail com a alteração."
            : i
            ? "O colaborador recebe um e-mail com a alteração."
            : paraSetor
              ? "Todos os servidores do setor recebem um e-mail; quem puder, assume — e o pedido sai da fila dos demais."
              : "O colaborador recebe um e-mail e vê o pedido na página inicial do portal."}
        </span>
      </div>
      <p className="comp-msg" aria-live="polite">
        {estado.erro ? <span className="erro">{estado.erro}</span> : estado.ok && !i ? (
          <span className="ok">Providência enviada{ultimoPara ? ` para ${ultimoPara}` : ""}{estado.avisado === 0 ? " (o e-mail não saiu — confira o cadastro; o pedido está no portal)" : ""}.</span>
        ) : null}
      </p>
    </form>
  );
}

/** Ponto colorido de cada movimentação no fio de conversa (modo `conversa`). */
const tomFio = (s: string) => (s === "cumprida" || s === "finalizada" ? "verde" : s === "pendente" || s === "devolvida" || s === "ajuste" || s === "cancelada" ? "terra" : "");

export function ProvidenciaItem({ p, hoje, podeMover, magistrado, mostrarPara = true, equipe = [], euNome = "", podeAssumir = false, conversa = false }: { p: ProvView; hoje: string; podeMover: boolean; magistrado: boolean; mostrarPara?: boolean; equipe?: string[]; euNome?: string; podeAssumir?: boolean; conversa?: boolean }) {
  // Ao cumprir, o cartão muda de caixa na mesma hora: a confirmação vai no recado do pé da tela. Sem conexão, avisa e mantém o texto.
  const [estado, acao, enviando] = useActionState<EstadoProv, FormData>(async (antes, f) => {
    const r = await mudarProvidencia(antes, f).catch((): EstadoProv => ({ erro: "Não salvou: sem conexão com o portal. Tente de novo." }));
    if (r.ok && f.get("situacao") === "cumprida") recado("Tarefa cumprida.");
    return r;
  }, {});
  const [estadoI, acaoI, enviandoI] = useActionState<EstadoProv, FormData>(interagirProvidencia, {});
  const [escolher, setEscolher] = useState<"" | "atribuir" | "apoio">("");
  const [alvoSel, setAlvoSel] = useState("");
  const [editando, setEditando] = useState(false);
  const [nota, setNota] = useState<"" | "cumprida" | "ajuste" | "comentar" | "aguardando">("");
  const campo = useRef<HTMLInputElement>(null);
  const mudar = (situacao: string, comNota = false) => {
    const f = new FormData();
    f.set("id", p.id);
    f.set("situacao", situacao);
    if (comNota && campo.current?.value) f.set("nota", campo.current.value);
    startTransition(() => acao(f));
  };
  const interagir = (op: string, comNota = false, alvo = "") => {
    const f = new FormData();
    f.set("id", p.id);
    f.set("op", op);
    if (alvo) f.set("alvo", alvo);
    if (comNota && campo.current?.value) f.set("nota", campo.current.value);
    startTransition(() => acaoI(f));
  };
  const feito = Boolean(estado.ok || estadoI.ok);
  const ocupado = enviando || enviandoI;
  const comServidor = p.situacao === "pendente" || p.situacao === "andamento" || p.situacao === "aguardando" || p.situacao === "ajuste";
  const aberta = comServidor || p.situacao === "cumprida";
  const vencida = comServidor && p.prazo && p.prazo < hoje;
  // Quem pediu confere o que foi cumprido (a ação já permitia; faltava o botão fora da mesa do juiz).
  const confere = magistrado || (Boolean(euNome) && p.por === euNome);
  const semResponsavel = Boolean(p.setorDestino) && !p.responsavel;
  // Editar (16/12/2026): quem escreveu corrige o pedido enquanto ninguém assumiu nem começou; o juiz, enquanto estiver em aberto.
  // No pedido a setor, só antes de alguém assumir; depois, o caminho é "Responder".
  const meuPedido = Boolean(euNome) && p.por === euNome;
  const podeEditar = p.setorDestino
    ? semResponsavel && comServidor && (magistrado || meuPedido)
    : equipe.length > 0 && (magistrado ? aberta : meuPedido && p.situacao === "pendente");
  const ultimoAjuste = p.situacao === "ajuste" ? [...p.historico].reverse().find((h) => h.situacao === "ajuste") : undefined;
  return (
    <article className={`prov s-${p.situacao} ${p.urgente && comServidor ? "prov-urgente" : ""}`}>
      <div className="comp-topo">
        {p.limite && comServidor ? <EtiquetaMaxima limite={p.limite} /> : p.urgente && comServidor && <span className="comp-sit s-atrasado">Urgente</span>}
        {p.comando && <span className="comp-sit s-publicado">{p.comando}</span>}
        <span className={`comp-sit s-${COR[p.situacao]}`}>{SIT[p.situacao]}</span>
        {p.setorDestino && <span className="comp-sit s-pendente">Setor: {p.setorDestino}</span>}
        {p.setorDestino && p.responsavel && <span className="comp-sit s-concluido">Assumida por {p.responsavel.split(" ")[0]}</span>}
        {p.prazo && aberta && <span className={`prov-prazo tn ${vencida ? "vencido" : ""}`}>{vencida ? "Prazo venceu em " : "Prazo: "}{br(p.prazo)}</span>}
        {p.origem && <span className="muted prov-prazo">{p.origem}</span>}
      </div>
      {mostrarPara && <div className="prov-para">Para <b>{p.para || `o setor ${p.setorDestino}`}</b>{semResponsavel && comServidor ? <span className="muted"> · ninguém assumiu ainda</span> : null}</div>}
      {p.apoios.length > 0 && <div className="prov-para prov-apoios">Apoio de <b>{p.apoios.join(" · ")}</b><span className="muted"> · a conclusão é de {p.para ? p.para.split(" ").slice(0, 2).join(" ") : "quem assumir"}</span></div>}
      <div className="prov-desc">{apresentarTexto(p.descricao)}</div>
      {p.processo && <div className="item-m"><span className="proc-inline">{apresentarProcesso(p.processo)}</span></div>}
      {!conversa && ultimoAjuste?.nota && <p className="comp-prov prov-ajuste"><b>Ajuste pedido:</b> {ultimoAjuste.nota}</p>}
      {!conversa && p.situacao === "cumprida" && p.resposta && <p className="comp-prov"><b>O que foi feito:</b> {p.resposta}</p>}
      <div className="comp-rodape muted">
        Pedida por {p.por || "—"} em {p.em}
        {p.alteradoPor ? ` · última movimentação: ${p.alteradoPor}, ${p.alteradoEm}` : ""}
      </div>
      {p.historico.length > 0 && conversa && (
        <ul className="fio">
          {p.historico.map((h, i) => (
            <li key={i} className={tomFio(h.situacao)}>
              <b>{(h.por || "—").split(" ").slice(0, 2).join(" ")}</b> {VERBO[h.situacao] || h.situacao} <span className="tn muted">· {h.em.slice(0, 5)} {h.em.slice(11, 16)}</span>
              {h.nota && !/^Pedido criado/.test(h.nota) ? <span className="fio-nota">&ldquo;{h.nota}&rdquo;</span> : null}
            </li>
          ))}
        </ul>
      )}
      {p.historico.length > 0 && !conversa && (
        <details className="prov-hist">
          <summary>Histórico ({p.historico.length})</summary>
          <ol>
            {p.historico.map((h, i) => (
              <li key={i}>
                <span className="tn muted">{h.em}</span> <b>{h.por}</b> {VERBO[h.situacao] || h.situacao}
                {h.nota && h.nota !== "Pedido criado" ? <span className="prov-hist-nota">: {h.nota}</span> : null}
              </li>
            ))}
          </ol>
        </details>
      )}
      {!feito && (
        <div className="comp-acoes">
          {podeAssumir && semResponsavel && comServidor && (
            <button type="button" className="btn btn-principal btn-p" disabled={ocupado} onClick={() => interagir("assumir")}>Assumir</button>
          )}
          {podeMover && p.situacao !== "andamento" && comServidor && (
            <button type="button" className="btn-texto" disabled={ocupado} onClick={() => mudar("andamento")}>Em andamento</button>
          )}
          {podeMover && p.situacao !== "aguardando" && comServidor && (p.para === euNome || p.responsavel === euNome) && (
            <button type="button" className="btn-texto" disabled={ocupado} onClick={() => setNota((v) => (v === "aguardando" ? "" : "aguardando"))}>Aguardando terceiro</button>
          )}
          {podeMover && comServidor && (
            <button type="button" className="btn btn-principal btn-p" disabled={ocupado} onClick={() => setNota((v) => (v === "cumprida" ? "" : "cumprida"))}>Cumprida</button>
          )}
          {aberta && (
            <button type="button" className="btn-texto" disabled={ocupado} onClick={() => setNota((v) => (v === "comentar" ? "" : "comentar"))}>Responder</button>
          )}
          {p.setorDestino && p.responsavel && comServidor && (p.responsavel === euNome || magistrado) && (
            <button type="button" className="btn-texto" disabled={ocupado} onClick={() => interagir("devolver")}>Devolver ao setor</button>
          )}
          {confere && p.situacao === "cumprida" && (
            <button type="button" className="btn btn-principal btn-p" disabled={ocupado} onClick={() => mudar("finalizada")}>Finalizar</button>
          )}
          {(p.situacao === "cumprida" ? confere : magistrado && p.situacao === "finalizada") && (
            <button type="button" className="btn-texto" disabled={ocupado} onClick={() => setNota((v) => (v === "ajuste" ? "" : "ajuste"))}>Reabrir para ajuste</button>
          )}
          {magistrado && comServidor && (
            <button type="button" className="btn-texto" disabled={ocupado} onClick={() => mudar("finalizada")}>Finalizar</button>
          )}
          {magistrado && comServidor && p.setorDestino && semResponsavel && equipe.length > 0 && (
            <button type="button" className="btn-texto" disabled={ocupado} onClick={() => { setAlvoSel(""); setEscolher((v) => (v === "atribuir" ? "" : "atribuir")); }}>Atribuir a um servidor</button>
          )}
          {magistrado && comServidor && equipe.length > 0 && (
            <button type="button" className="btn-texto" disabled={ocupado} onClick={() => { setAlvoSel(""); setEscolher((v) => (v === "apoio" ? "" : "apoio")); }}>Vincular apoio</button>
          )}
          {podeEditar && (
            <button type="button" className="btn-texto" onClick={() => setEditando((v) => !v)} aria-expanded={editando}>{editando ? "Fechar edição" : "Editar"}</button>
          )}
          {magistrado && aberta && (
            <button type="button" className="btn-texto perigo" disabled={ocupado} onClick={() => mudar("cancelada")}>Cancelar</button>
          )}
          <span aria-live="polite" className="comp-msg-in">
            {ocupado ? "Salvando…" : estado.erro || estadoI.erro ? <span className="erro">{estado.erro || estadoI.erro}</span> : estadoI.avisado === 0 ? "Salvo, mas o e-mail não saiu — confira o cadastro." : null}
          </span>
        </div>
      )}
      {!magistrado && podeMover && aberta && vaiParaAssinatura(p) && <EncaminharAssinatura p={p} />}
      {escolher && !feito && (
        <div className="aviso-recusa prov-escolher">
          <select className="ent" value={alvoSel} onChange={(e) => setAlvoSel(e.target.value)} aria-label={escolher === "atribuir" ? "Servidor que recebe a providência" : "Servidor que entra como apoio"}>
            <option value="">{escolher === "atribuir" ? "Atribuir a…" : "Vincular como apoio…"}</option>
            {equipe.filter((n) => n !== p.para && n !== p.responsavel && !p.apoios.includes(n)).map((n) => <option key={n}>{n}</option>)}
          </select>
          <button type="button" className="btn btn-principal btn-p" disabled={ocupado || !alvoSel} onClick={() => { interagir(escolher, false, alvoSel); setEscolher(""); }}>
            {escolher === "atribuir" ? "Atribuir" : "Vincular"}
          </button>
          <span className="muted tn">{escolher === "atribuir" ? "A providência sai da fila do setor e vai para a mesa do servidor, com aviso por e-mail." : "O apoio vê tudo e comenta; a conclusão segue com o responsável. Aviso por e-mail."}</span>
        </div>
      )}
      {nota && !feito && (
        <div className="aviso-recusa">
          <input
            ref={campo}
            className="ent"
            maxLength={1000}
            placeholder={nota === "cumprida" ? "O que foi feito (opcional, quem pediu vê)" : nota === "comentar" ? "Sua mensagem (todos os envolvidos e o juiz veem)" : nota === "aguardando" ? "De quem se espera o quê (opcional)" : "O que precisa ser ajustado"}
          />
          <button
            type="button"
            className={nota === "cumprida" ? `btn btn-principal btn-estado${ocupado ? " salvando" : estado.erro ? " falhou" : ""}` : "btn btn-linha"}
            disabled={ocupado}
            onClick={() => (nota === "comentar" ? interagir("comentar", true) : mudar(nota, true))}
          >
            {nota === "cumprida" ? (ocupado ? "Salvando" : estado.erro ? "Tentar de novo" : "Confirmar") : nota === "comentar" ? "Enviar" : nota === "aguardando" ? "Marcar" : "Reabrir"}
          </button>
        </div>
      )}
      {editando && podeEditar && !feito && <FormProvidencia equipe={equipe} inicial={p} aoSalvar={() => { setEditando(false); recado("Alteração salva."); }} />}
      {feito && <p className="comp-msg"><span className="ok">Movimentação registrada.</span></p>}
    </article>
  );
}

