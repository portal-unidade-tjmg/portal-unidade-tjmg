import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { demoMode } from "@/lib/config";
import { DESPACHO_MINUTOS, diasSemPresencial, horariosExemplo, horariosLivres, listarDespachos, type DespachoMarcado } from "@/lib/despachos";
import { CancelarDespacho } from "@/components/CancelarDespacho";
import { cancelarMeuDespacho } from "./acao";
import { IconeRelogio } from "@/components/icones";
import { OabShell, sessaoOAB } from "@/components/OabShell";
import { FormDespacho } from "./FormDespacho";
import { getUnidade } from "@/lib/unidade";

export const metadata: Metadata = { title: "Agendar despacho" };
export const dynamic = "force-dynamic";

export default async function Despacho() {
  const { email, nome } = await sessaoOAB();
  if (!email) redirect("/oab");
  const [horariosTodos, meus] = demoMode
    ? [horariosExemplo(), [] as DespachoMarcado[]]
    : await Promise.all([horariosLivres(), listarDespachos(email.toLowerCase()).then((l) => l || [])]);
  const restricoes = await diasSemPresencial();
  const semPresencial = restricoes.filter((d) => d.alcance === "video").map((d) => d.data);
  // Dia "sem atendimento" (nem videoconferência): some das opções — o advogado vê só o que está disponível.
  const semAtendimento = new Set(restricoes.filter((d) => d.alcance === "nada").map((d) => d.data));
  const fDia = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const horarios = horariosTodos === null ? null : horariosTodos.filter((h) => !semAtendimento.has(fDia(h)));
  const u = await getUnidade();
  const quando = (iso: string) =>
    new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <OabShell
      email={email}
      voltar
      titulo="Agendar despacho"
      frase="Escolha um horário livre na agenda do Juízo. O despacho pode ser presencial, no gabinete do juiz, ou por videoconferência."
      lateral={
        <div className="oab-prazo aberto">
          <IconeRelogio size={22} />
          <span>
            <b>{DESPACHO_MINUTOS} minutos por despacho</b>
            Segunda a sexta, das 13h às 17h.
          </span>
        </div>
      }
    >
      {meus.map((d) => (
        <section key={d.id} className="desp-meu" aria-label="Seu despacho marcado">
          <h2>Seu despacho marcado</h2>
          <p><b>{quando(d.inicio)}</b>{d.processo ? ` · processo ${d.processo}` : ""}</p>
          {/presencial/i.test(d.titulo) ? (
            <p>Presencial, no gabinete do juiz{u.endereco ? `: ${u.endereco}` : ""}.</p>
          ) : (
            <p>Link da videoconferência: <a href={u.linkVideo} target="_blank" rel="noreferrer">{u.linkVideo}</a></p>
          )}
          <p className="muted" style={{ fontSize: 14 }}>Não vai poder comparecer? Cancele para liberar o horário e, se quiser, marque outro.</p>
          <div><CancelarDespacho id={d.id} acao={cancelarMeuDespacho} /></div>
        </section>
      ))}

      {horarios === null ? (
        <section className="cartao oab-fechado">
          <h2>Agendamento indisponível no momento</h2>
          <p>Não foi possível consultar a agenda agora. Tente de novo em alguns minutos.</p>
        </section>
      ) : (
        <FormDespacho horarios={horarios} nomeInicial={nome} email={email} link={u.linkVideo} endereco={u.endereco} unidade={u.nome} minutos={DESPACHO_MINUTOS} semPresencial={semPresencial} />
      )}

      <section className="oab-regras">
        <h2>Como funciona</h2>
        <ul>
          <li>Os horários mostrados já descontam audiências e compromissos do Juízo.</li>
          <li>Os horários ficam disponíveis para as próximas duas semanas, com pelo menos 18 horas de antecedência.</li>
          <li>Pedido de prioridade exige a hipótese legal que justifica não aguardar a ordem cronológica. Ele vai direto ao gabinete; marcar despacho é opcional.</li>
          <li>Cada advogado pode ter um despacho marcado por vez. Para trocar o horário, cancele o despacho marcado nesta página e escolha outro.</li>
          <li>Escolha entre despacho presencial, no gabinete do juiz, ou por videoconferência. Em alguns dias o Juízo atende só por videoconferência; esses dias aparecem marcados como “só vídeo”.</li>
          <li>Ao confirmar, os dados do despacho aparecem na tela e chegam também no seu e-mail. Recomendamos guardar a tela em PDF.</li>
        </ul>
      </section>
    </OabShell>
  );
}
