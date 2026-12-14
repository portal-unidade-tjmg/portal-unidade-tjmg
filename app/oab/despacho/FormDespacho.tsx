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
  const [dia, setDia] = useState(dias[0]?.[0] || "");
  const [inicio, setInicio] = useState("");
  const [prioridade, setPrioridade] = useState(false);
  const [querDespacho, setQuerDespacho] = useState(false);
  const comDespacho = !prioridade || querDespacho;
  const [hipotese, setHipotese] = useState("");
  const [dispositivo, setDispositivo] = useState("");
  const hipoteseOk = !prioridade || (hipotese && (hipotese !== "outra" || dispositivo.trim().length >= 4));
  const [copiado, setCopiado] = useState(false);
  const [modalidade, setModalidade] = useState<"video" | "presencial">("video");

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
  const horasDoDia = soVideo(dia) ? [] : dias.find(([k]) => k === dia)?.[1] || [];

  return (
    <form
      className="pedido"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        startTransition(() => acao(dados));
      }}
    >
      <div className="desp-prior">
        <label className="desp-check">
          <input
            type="checkbox"
            name="prioridade"
            value="1"
            checked={prioridade}
            onChange={(e) => { setPrioridade(e.target.checked); setQuerDespacho(false); }}
          />
          <span>
            <b>O pedido é de prioridade para um processo</b>
            <span className="muted">Só quando houver prioridade prevista em lei que justifique não aguardar a ordem cronológica.</span>
          </span>
        </label>
        {prioridade && (
          <div className="desp-prior-aviso" aria-live="polite">
            <fieldset className="desp-hip">
              <legend className="rot">Hipótese legal de prioridade <span className="obrig">obrigatória</span></legend>
              <div className="hip-opcoes">
                {HIPOTESES.map((h) => (
                  <label key={h.id} className="hip-opcao">
                    <input
                      type="radio"
                      name="hipotese"
                      value={h.id}
                      checked={hipotese === h.id}
                      onChange={() => setHipotese(h.id)}
                      required
                    />
                    <span>
                      <b>{h.rotulo}</b>
                      {h.base && <span className="muted">{h.base}</span>}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            {hipotese === "outra" && (
              <label className="desp-hip">
                <span className="rot">Dispositivo legal</span>
                <input
                  name="dispositivo"
                  className="ent"
                  value={dispositivo}
                  onChange={(e) => setDispositivo(e.target.value)}
                  placeholder="Ex.: art. 1.048, IV, do CPC"
                  required
                />
              </label>
            )}
            <p className="muted desp-hip-nota">
              Sem uma dessas hipóteses, o processo segue a ordem cronológica de conclusão (art. 12 do CPC).
            </p>
            <p>
              Pedidos de prioridade são <b>encaminhados direto ao gabinete</b>, que os analisa sem necessidade de
              despacho. Ainda assim você quer marcar um despacho?
            </p>
            <div className="pilulas">
              <label className="pilula">
                <input type="radio" name="quer_despacho" value="nao" checked={!querDespacho} onChange={() => setQuerDespacho(false)} />
                <span>Não, só encaminhar o pedido</span>
              </label>
              <label className="pilula">
                <input type="radio" name="quer_despacho" value="sim" checked={querDespacho} onChange={() => setQuerDespacho(true)} disabled={!dias.length} />
                <span>Sim, quero também o despacho</span>
              </label>
            </div>
            {!dias.length && <p className="muted">Não há horários livres nas próximas duas semanas.</p>}
          </div>
        )}
      </div>

      {comDespacho && (<>
      <fieldset className="campo">
        <legend>1. Como prefere o despacho</legend>
        <div className="resp-ops">
          <label className="resp-op">
            <input type="radio" name="modalidade" value="video" checked={modalidade === "video"} onChange={() => setModalidade("video")} />
            <span><b>Videoconferência</b>Com o link enviado na confirmação</span>
          </label>
          <label className="resp-op">
            <input
              type="radio"
              name="modalidade"
              value="presencial"
              checked={modalidade === "presencial"}
              onChange={() => {
                setModalidade("presencial");
                if (bloqueados.has(dia)) { setDia(dias.find(([k]) => !bloqueados.has(k))?.[0] || ""); setInicio(""); }
              }}
            />
            <span><b>Presencial</b>No gabinete do juiz, no fórum</span>
          </label>
        </div>
        {modalidade === "presencial" && dias.some(([k]) => bloqueados.has(k)) && (
          <p className="muted desp-so-video">Nos dias marcados “só vídeo”, o Juízo atende apenas por videoconferência.</p>
        )}
      </fieldset>

      <fieldset className="campo">
        <legend>2. Escolha o dia</legend>
        <div className="desp-dias">
          {dias.map(([k, hs]) => {
            const d = new Date(hs[0]);
            const [semana, data] = fDia.format(d).split(", ");
            return (
              <button
                type="button"
                key={k}
                className={`desp-dia ${k === dia ? "ativo" : ""} ${soVideo(k) ? "so-video" : ""}`}
                aria-pressed={k === dia}
                disabled={soVideo(k)}
                title={soVideo(k) ? "Neste dia, só por videoconferência" : undefined}
                onClick={() => { setDia(k); setInicio(""); }}
              >
                <span className="desp-semana">{semana.replace("-feira", "")}</span>
                <b>{data}</b>
                <span className="desp-qtd">{soVideo(k) ? "só vídeo" : `${hs.length} livre${hs.length === 1 ? "" : "s"}`}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="campo">
        <legend>3. Escolha o horário</legend>
        <div className="pilulas desp-horas">
          {horasDoDia.map((h) => (
            <label key={h} className="pilula">
              <input type="radio" name="inicio" value={h} checked={inicio === h} onChange={() => setInicio(h)} />
              <span className="tn">{fHora.format(new Date(h))}</span>
            </label>
          ))}
        </div>
      </fieldset>
      </>)}

      <fieldset className="campo">
        <legend>{comDespacho ? "4. " : ""}Seus dados</legend>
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
          <span className="rot">{prioridade ? "Por que o processo precisa de prioridade?" : "Assunto do despacho"}</span>
          <textarea
            name="assunto"
            className="ent"
            rows={3}
            placeholder={prioridade ? "Em poucas linhas, o motivo da urgência." : "Em poucas linhas, o que será tratado."}
          />
        </label>
      </fieldset>

      {estado.erro && <div className="erro" role="alert">{estado.erro}</div>}

      <div className="pedido-enviar">
        <span className="muted">
          {!hipoteseOk
            ? "Indique a hipótese legal de prioridade para continuar."
            : !comDespacho
            ? "O pedido vai para o gabinete, sem despacho."
            : inicio ? `Selecionado: ${fLongo.format(new Date(inicio))}` : "Escolha um horário para continuar."}
        </span>
        <button type="submit" className="btn btn-principal" disabled={enviando || (comDespacho && !inicio) || !hipoteseOk}>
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
    </form>
  );
}
