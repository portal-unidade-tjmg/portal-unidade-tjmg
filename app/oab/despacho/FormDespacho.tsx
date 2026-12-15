"use client";
import Link from "next/link";
import { startTransition, useActionState, useMemo, useState } from "react";
import { marcarDespacho, type EstadoDespacho } from "./acao";
import { IconeCheck, IconeExterno } from "@/components/icones";
import { HIPOTESES } from "@/lib/hipoteses";

const TZ = "America/Sao_Paulo";
const fDia = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long", day: "2-digit", month: "2-digit" });
const fHora = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const fChave = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const fLongo = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

type Props = { horarios: string[]; nomeInicial: string; email: string; link: string; endereco: string; unidade: string; minutos: number; semPresencial?: string[] };

export function FormDespacho(p: Props) {
  const [estado, acao, enviando] = useActionState<EstadoDespacho, FormData>(marcarDespacho, {});
  const dias = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const h of p.horarios) {
      const k = fChave.format(new Date(h));
      m.set(k, [...(m.get(k) || []), h]);
    }
    return [...m.entries()];
  }, [p.horarios]);
  const [dia, setDia] = useState("");
  const [inicio, setInicio] = useState("");
  // Passo a passo (14/12/2026): cada etapa aparece quando a anterior foi respondida.
  const [objetivo, setObjetivo] = useState<"" | "despacho" | "prioridade">("");
  const prioridade = objetivo === "prioridade";
  const setPrioridade = (v: boolean) => setObjetivo(v ? "prioridade" : "despacho");
  const [querDespacho, setQuerDespacho] = useState<"" | "sim" | "nao">("");
  const comDespacho = objetivo === "despacho" || querDespacho === "sim";
  const [hipotese, setHipotese] = useState("");
  const [dispositivo, setDispositivo] = useState("");
  const hipoteseOk = !prioridade || Boolean(hipotese && (hipotese !== "outra" || dispositivo.trim().length >= 4));
  const [copiado, setCopiado] = useState(false);
  const [modalidade, setModalidade] = useState<"" | "video" | "presencial">("");

  if (estado.ok && !estado.inicio) {
    return (
      <section className="pedido-ok" aria-live="polite">
        <span className="pedido-ok-ic"><IconeCheck size={26} /></span>
        <h2>Pedido encaminhado ao gabinete</h2>
        <p>
          O pedido de prioridade do processo <b className="nowrap">{estado.processo}</b> foi encaminhado ao gabinete,
          que vai analisá-lo sem necessidade de despacho.
        </p>
        <div className="pedido-ok-acoes">
          <Link href="/oab" className="btn btn-linha">Voltar à área da advocacia</Link>
        </div>
      </section>
    );
  }

  if (estado.ok && estado.inicio) {
    const quando = fLongo.format(new Date(estado.inicio));
    const presencial = estado.modalidade === "presencial";
    const mensagem =
      `Despacho agendado – ${p.unidade}\n` +
      `Data e horário: ${quando} (horário de Brasília)\n` +
      `Modalidade: ${presencial ? "presencial" : "por videoconferência"}\n` +
      `Processo: ${estado.processo}\n` +
      (presencial ? `Local: ${p.endereco || "gabinete do juiz, no fórum"}` : `Link de acesso: ${p.link}`);
    return (
      <section className="pedido-ok desp-ok" aria-live="polite">
        <span className="pedido-ok-ic"><IconeCheck size={26} /></span>
        <h2>Despacho agendado</h2>
        <p className="desp-quando">{quando}</p>
        <p>Processo <b className="nowrap">{estado.processo}</b>. {presencial ? "Presencial, no gabinete do juiz" : "Por videoconferência"}.</p>

        {presencial ? (
          <div className="desp-acesso">
            <span className="rot">Local</span>
            <span>{p.endereco || "Gabinete do juiz, no fórum"}</span>
          </div>
        ) : (
          <div className="desp-acesso">
            <span className="rot">Link de acesso</span>
            <a href={p.link} target="_blank" rel="noopener noreferrer">{p.link}</a>
          </div>
        )}

        <p className="desp-salve" role="note">
          <b>Enviamos a confirmação para {p.email}</b>, com a data, o horário e {presencial ? "o local" : "o link"} (se não
          encontrar, confira a caixa de spam). Recomendamos também guardar esta tela: use o botão <b>Salvar em PDF ou
          imprimir</b>, logo abaixo. {presencial ? "No horário marcado, compareça ao Fórum e procure a secretaria." : "No horário marcado, entre pelo link acima."}
        </p>
        {estado.prioridade && <p className="desp-extra">O pedido de prioridade deste processo também foi encaminhado ao gabinete.</p>}
        {estado.erro && <p className="erro desp-extra">{estado.erro}</p>}

        <div className="pedido-ok-acoes">
          <button
            type="button"
            className="btn btn-principal"
            onClick={() => navigator.clipboard?.writeText(mensagem).then(() => setCopiado(true)).catch(() => {})}
          >
            {copiado ? "Dados copiados" : "Copiar dados do despacho"}
          </button>
          <button type="button" className="btn btn-linha" onClick={() => window.print()}>Salvar em PDF ou imprimir</button>
          {!presencial && (
            <a href={p.link} target="_blank" rel="noopener noreferrer" className="btn btn-linha">
              Abrir link <IconeExterno size={15} />
            </a>
          )}
        </div>
        <p className="desp-voltar"><Link href="/oab">Voltar à área da advocacia</Link></p>
      </section>
    );
  }

  if (!dias.length && !prioridade) {
    return (
      <section className="cartao oab-fechado">
        <h2>Nenhum horário livre nas próximas duas semanas</h2>
        <p>A agenda do Juízo está cheia neste período. Tente de novo nos próximos dias, quando novos horários forem liberados.</p>
        <p>Se o seu caso é pedir prioridade para um processo, você pode encaminhar o pedido direto ao gabinete.</p>
        <div className="pedido-ok-acoes">
          <button type="button" className="btn btn-linha" onClick={() => setPrioridade(true)}>Pedir prioridade sem despacho</button>
        </div>
      </section>
    );
  }

  const bloqueados = new Set(p.semPresencial || []);
  const soVideo = (k: string) => modalidade === "presencial" && bloqueados.has(k);
  const horasDoDia = !dia || soVideo(dia) ? [] : dias.find(([k]) => k === dia)?.[1] || [];
  const hipSel = HIPOTESES.find((h) => h.id === hipotese);
  // Quando os dados aparecem: despacho com horário escolhido, ou prioridade decidida sem despacho.
  const prontoDados = (comDespacho && Boolean(inicio)) || (prioridade && hipoteseOk && querDespacho === "nao");
  let n = 0;
  const passo = () => ++n;

  return (
    <form
      className="pedido desp-passos"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        startTransition(() => acao(dados));
      }}
    >
      {prioridade && <input type="hidden" name="prioridade" value="1" />}
      {prioridade && <input type="hidden" name="quer_despacho" value={querDespacho === "sim" ? "sim" : "nao"} />}

      <fieldset className="dp-etapa">
        <legend><i className="tn">{passo()}</i>O que você precisa?</legend>
        <div className="dp-escolhas">
          <button type="button" className="dp-escolha" aria-pressed={objetivo === "despacho"} disabled={!dias.length}
            onClick={() => { setObjetivo("despacho"); setQuerDespacho(""); }}>
            <b>Despachar com o juiz</b>
            <span>{dias.length ? "Por videoconferência ou no Fórum, em horário livre." : "Sem horários livres nas próximas duas semanas."}</span>
          </button>
          <button type="button" className="dp-escolha" aria-pressed={prioridade}
            onClick={() => { setObjetivo("prioridade"); setQuerDespacho(""); }}>
            <b>Pedir prioridade legal</b>
            <span>Vai direto ao gabinete; se quiser, você despacha também.</span>
          </button>
        </div>
      </fieldset>

      {prioridade && (
        <fieldset className="dp-etapa dp-entra">
          <legend><i className="tn">{passo()}</i>Qual a hipótese legal?</legend>
          <div className="dp-chips">
            {HIPOTESES.map((h) => (
              <label key={h.id} className="dp-chip">
                <input type="radio" name="hipotese" value={h.id} checked={hipotese === h.id} onChange={() => setHipotese(h.id)} />
                <span>{h.rotulo}</span>
              </label>
            ))}
          </div>
          {hipSel?.base && <p className="dp-base">{hipSel.base}</p>}
          {hipotese === "outra" && (
            <label className="campo dp-disp">
              <span className="rot">Dispositivo legal</span>
              <input name="dispositivo" className="ent" value={dispositivo} onChange={(e) => setDispositivo(e.target.value)} placeholder="Ex.: art. 1.048, IV, do CPC" />
            </label>
          )}
          <p className="dp-nota">Sem uma dessas hipóteses, o processo segue a ordem cronológica de conclusão (art. 12 do CPC).</p>
          {hipoteseOk && (
            <div className="dp-alerta" role="note">
              <b>Atenção: a prioridade legal não passa o processo à frente de todos.</b>
              <p>Os processos com prioridade legal seguem, entre si, a ordem cronológica de conclusão (art. 12, § 3º, do CPC). Para ser analisado antes dos que já aguardam, é preciso <b>demonstrar a urgência concreta do caso</b>: a causa que exija urgência no julgamento, assim reconhecida por decisão fundamentada (art. 12, § 2º, IX, do CPC).</p>
            </div>
          )}
        </fieldset>
      )}

      {prioridade && hipoteseOk && (
        <fieldset className="dp-etapa dp-entra">
          <legend><i className="tn">{passo()}</i>Quer também despachar?</legend>
          <p className="dp-texto">O pedido de prioridade é <b>encaminhado direto ao gabinete</b>, que o analisa sem necessidade de despacho.</p>
          <div className="dp-escolhas dp-curtas">
            <button type="button" className="dp-escolha" aria-pressed={querDespacho === "nao"} onClick={() => { setQuerDespacho("nao"); setInicio(""); }}>
              <b>Não, só encaminhar o pedido</b>
            </button>
            <button type="button" className="dp-escolha" aria-pressed={querDespacho === "sim"} disabled={!dias.length} onClick={() => setQuerDespacho("sim")}>
              <b>Sim, quero também o despacho</b>
              {!dias.length && <span>Sem horários livres nas próximas duas semanas.</span>}
            </button>
          </div>
        </fieldset>
      )}

      {comDespacho && (
        <fieldset className="dp-etapa dp-entra">
          <legend><i className="tn">{passo()}</i>Como prefere o despacho?</legend>
          <div className="dp-escolhas dp-curtas">
            <label className={`dp-escolha${modalidade === "video" ? " on" : ""}`}>
              <input type="radio" name="modalidade" value="video" checked={modalidade === "video"} onChange={() => setModalidade("video")} className="sr-only" />
              <b>Videoconferência</b><span>Com o link enviado na confirmação</span>
            </label>
            <label className={`dp-escolha${modalidade === "presencial" ? " on" : ""}`}>
              <input type="radio" name="modalidade" value="presencial" checked={modalidade === "presencial"} className="sr-only"
                onChange={() => { setModalidade("presencial"); if (bloqueados.has(dia)) { setDia(""); setInicio(""); } }} />
              <b>Presencial</b><span>No gabinete do juiz, no Fórum</span>
            </label>
          </div>
          {modalidade === "presencial" && dias.some(([k]) => bloqueados.has(k)) && (
            <p className="dp-nota">Nos dias marcados “só vídeo”, o Juízo atende apenas por videoconferência.</p>
          )}
        </fieldset>
      )}

      {comDespacho && modalidade && (
        <fieldset className="dp-etapa dp-entra">
          <legend><i className="tn">{passo()}</i>Escolha o dia</legend>
          <div className="desp-dias">
            {dias.map(([k, hs]) => {
              const d = new Date(hs[0]);
              const [semana, data] = fDia.format(d).split(", ");
              return (
                <button type="button" key={k} className={`desp-dia ${k === dia ? "ativo" : ""} ${soVideo(k) ? "so-video" : ""}`} aria-pressed={k === dia}
                  disabled={soVideo(k)} title={soVideo(k) ? "Neste dia, só por videoconferência" : undefined} onClick={() => { setDia(k); setInicio(""); }}>
                  <span className="desp-semana">{semana.replace("-feira", "")}</span>
                  <b>{data}</b>
                  <span className="desp-qtd">{soVideo(k) ? "só vídeo" : `${hs.length} livre${hs.length === 1 ? "" : "s"}`}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {comDespacho && modalidade && dia && (
        <fieldset className="dp-etapa dp-entra">
          <legend><i className="tn">{passo()}</i>Escolha o horário</legend>
          <div className="pilulas desp-horas">
            {horasDoDia.map((h) => (
              <label key={h} className="pilula">
                <input type="radio" name="inicio" value={h} checked={inicio === h} onChange={() => setInicio(h)} />
                <span className="tn">{fHora.format(new Date(h))}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {prontoDados && (
        <fieldset className="dp-etapa dp-entra">
          <legend><i className="tn">{passo()}</i>Seus dados</legend>
          <div className="campo-duplo">
            <label className="campo">
              <span className="rot">Nome completo</span>
              <input name="nome" className="ent" autoComplete="name" defaultValue={p.nomeInicial} />
            </label>
            <label className="campo">
              <span className="rot">OAB (seccional e número)</span>
              <input name="oab" className="ent" placeholder="Ex.: MG 123.456" />
            </label>
            <label className="campo">
              <span className="rot">Número do processo</span>
              <input name="processo" className="ent proc-ent" inputMode="numeric" autoComplete="off" placeholder="0000000-00.0000.8.13.0000" />
            </label>
            <label className="campo">
              <span className="rot">Telefone <span className="opc">opcional</span></span>
              <input name="telefone" className="ent" inputMode="tel" autoComplete="tel" placeholder="(31) 90000-0000" />
            </label>
          </div>
          <label className="campo">
            <span className="rot">{prioridade ? "Qual a urgência concreta do caso?" : "Assunto do despacho"}</span>
            <textarea name="assunto" className="ent" rows={3} placeholder={prioridade ? "O fato que torna o caso urgente e o que se perde se ele esperar a sua vez (ex.: risco à saúde, prazo, perecimento do direito)." : "Em poucas linhas, o que será tratado."} />
          </label>

          {estado.erro && <div className="erro" role="alert">{estado.erro}</div>}

          <div className="pedido-enviar">
            <span className="muted">{comDespacho && inicio ? `Selecionado: ${fLongo.format(new Date(inicio))}` : "O pedido vai para o gabinete, sem despacho."}</span>
            <button type="submit" className="btn btn-principal" disabled={enviando}>
              {enviando ? "Enviando…" : !comDespacho ? "Encaminhar ao gabinete" : prioridade ? "Encaminhar e marcar despacho" : "Confirmar despacho"}
            </button>
          </div>
          <p className="muted desp-nota">
            {comDespacho
              ? modalidade === "presencial"
                ? "Ao confirmar, a data e o local aparecem nesta tela e chegam também no seu e-mail."
                : "Ao confirmar, a data e o link da videoconferência aparecem nesta tela e chegam também no seu e-mail."
              : "Ao enviar, a confirmação aparece nesta tela."}
          </p>
        </fieldset>
      )}
    </form>
  );
}
