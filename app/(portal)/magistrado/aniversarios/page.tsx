import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { ehAdmin } from "@/lib/papel";
import { ddmm, longDate, ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import { deHoje, getAniversariantes, getModo, getParabens, msgPadrao, proximos, recebeFaixa, textoDe, type Aniversariante } from "@/lib/aniversarios";
import { BotaoDecidir, BotaoMarcar, SeletorModo } from "@/components/Parabens";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Aniversários" };

const SIT: Record<string, [string, string]> = {
  visivel: ["Visível para o aniversariante", "verde"],
  pendente: ["Aguarda sua aprovação", "ambar"],
  vetada: ["Vetada, o aniversariante não vê", "vermelho"],
};

function Situacao({ a }: { a: Aniversariante }) {
  if (a.oculto) return <span className="etq-c cinza">Pediu para não aparecer</span>;
  if (!a.email) return <span className="etq-c vermelho">Sem e-mail na ficha: não recebe a faixa</span>;
  if (!a.confirmado) return <span className="etq-c ambar">Aguarda sua confirmação: sem faixa até lá</span>;
  return <span className="etq-c verde">Confirmado por você</span>;
}

function Texto({ a }: { a: Aniversariante }) {
  if (!a.msgPersonalizada) return <p className="muted parab-txt">Mensagem padrão</p>;
  return (
    <div className="parab-txt">
      <p>“{a.msgPersonalizada}”</p>
      <div className="parab-linha-fina">
        <span className="muted">{a.msgAprovada ? "Personalizada · aprovada" : "Personalizada · aguarda sua aprovação (até lá, vai a padrão)"}</span>
        <BotaoMarcar op="aprovarTexto" linha={a.linha} nome={a.nome} valor={!a.msgAprovada} rotulo={a.msgAprovada ? "Desfazer aprovação" : "Aprovar texto"} linhaFina />
      </div>
    </div>
  );
}

function Confirmar({ a }: { a: Aniversariante }) {
  if (!a.email || a.oculto) return null;
  return <BotaoMarcar op="confirmar" linha={a.linha} nome={a.nome} valor={!a.confirmado} rotulo={a.confirmado ? "Desfazer confirmação" : "Confirmar"} linhaFina />;
}

export default async function Aniversarios() {
  const u = await requireUser();
  if (!ehAdmin(u)) {
    return (
      <main className="pagina">
        <TituloPagina etq="Administração" a="Aniversários" b="do mês." />
        <Vazio>Esta área é só do administrador.</Vazio>
      </main>
    );
  }
  const hoje = ymd();
  const [lista, parabens, modo] = await Promise.all([seguro(getAniversariantes(0)), getParabens().catch(() => []), getModo(0).catch(() => "na hora" as const)]);
  const todos = lista || [];
  const padrao = await msgPadrao();
  const doDia = deHoje(todos, hoje);
  const prox = proximos(todos, 30, hoje).filter((a) => a.data !== hoje);
  const comEmail = todos.filter((a) => a.email).length;
  const confirmados = todos.filter(recebeFaixa).length;

  return (
    <main className="pagina">
      <div>
        <p className="sub"><Link href="/magistrado">Área do magistrado</Link> › Aniversários</p>
        <TituloPagina etq="Administração" a="Aniversários" b="e mensagens." />
        <p className="sub">
          Só você vê esta página e os e-mails. A faixa de parabéns aparece apenas para quem tem e-mail na ficha e foi confirmado. Data, e-mail e texto se editam em <Link href="/pessoas">Pessoas</Link>.{" "}
          {lista ? <span className="tn">{todos.length} aniversariantes · {comEmail} com e-mail · {confirmados} confirmados.</span> : <span className="erro">Não foi possível ler a aba Aniversariantes agora.</span>}
        </p>
      </div>

      <div className="parab-adm">
        <div className="parab-adm-principal">
          <section className="painel" aria-labelledby="hoje">
            <div className="painel-topo"><h2 id="hoje">Hoje · {longDate(hoje)}</h2></div>
            {doDia.length === 0 && <Vazio>Nenhum aniversário hoje.</Vazio>}
            {doDia.map((a) => {
              const msgs = parabens.filter((p) => p.data === hoje && p.para === a.email && a.email);
              const vet = msgs.filter((m) => m.situacao === "vetada").length;
              return (
                <div key={a.linha} className="parab-adm-dia">
                  <div className="parab-linha">
                    <div className="parab-quem">
                      <b>{a.nome}</b>
                      <span className="muted">{a.email || "sem e-mail"}{a.confirmado ? ` · confirmado em ${a.confirmado}` : ""}</span>
                    </div>
                    <Situacao a={a} />
                    <Confirmar a={a} />
                  </div>
                  <p className="parab-txt">“{textoDe(a, padrao)}”</p>
                  {a.msgPersonalizada && !a.msgAprovada && <Texto a={a} />}
                  <h3 className="c-h3">Mensagens para {a.nome.split(" ")[0]} <span className="muted tn">· {msgs.length} recebidas{vet ? ` · ${vet} vetada${vet === 1 ? "" : "s"}` : ""}</span></h3>
                  {msgs.length === 0 && <Vazio>Nenhuma mensagem ainda.</Vazio>}
                  {msgs.map((m) => (
                    <div key={m.id} className={`parab-adm-msg ${m.situacao}`}>
                      <div>
                        <p>{m.texto || <span className="muted">Só deu parabéns, sem mensagem.</span>}</p>
                        <span className="muted">{m.de} · {m.quando} · <span className={`etq-c ${SIT[m.situacao][1]}`}>{SIT[m.situacao][0]}</span>{m.decididoPor ? ` · ${m.decididoPor}, ${m.decididoEm}` : ""}</span>
                      </div>
                      <BotaoDecidir id={m.id} situacao={m.situacao} />
                    </div>
                  ))}
                </div>
              );
            })}
            <p className="muted parab-nota">Mensagem vetada some na hora para o aniversariante; quem escreveu não é avisado. Tudo fica registrado na aba Parabéns.</p>
          </section>
        </div>

        <aside className="parab-adm-lado">
          <section className="painel" aria-labelledby="prox">
            <div className="painel-topo"><h2 id="prox">Próximos 30 dias</h2></div>
            {prox.length === 0 && <Vazio>Nenhum aniversário nos próximos 30 dias.</Vazio>}
            {prox.map((a) => (
              <div key={a.linha} className="parab-prox">
                <div className="parab-linha-fina"><b>{a.nome}</b><span className="tn muted">{ddmm(a.data)}</span></div>
                <span className="muted">{a.email || "sem e-mail na ficha"}</span>
                <div className="parab-linha-fina"><Situacao a={a} /><Confirmar a={a} /></div>
                <Texto a={a} />
              </div>
            ))}
          </section>
          <section className="painel" aria-labelledby="mod">
            <div className="painel-topo"><h2 id="mod">Mensagens dos colegas</h2></div>
            <SeletorModo modo={modo} />
            <p className="muted parab-nota">Texto padrão da faixa: “{padrao}”</p>
          </section>
        </aside>
      </div>
    </main>
  );
}
