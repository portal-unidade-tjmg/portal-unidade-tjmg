import type { Metadata } from "next";
import { requireUser } from "@/lib/user";
import { perfil } from "@/lib/papel";
import { getAgentes, getRede, podeVerInfancia, redeLigada } from "@/lib/rede";
import type { Comunicacao, SitRede } from "@/lib/rede-tipos";
import { seguro } from "@/lib/seguro";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { CabPagina } from "@/components/CabPagina";
import { Vazio } from "@/components/Vazio";
import { AgentesRede, ItemRede } from "@/components/Infancia";
import { AtualizarSozinha } from "@/components/mesa/AtualizarSozinha";

export const metadata: Metadata = { title: "Infância e Juventude" };

/** O que a Rede de proteção avisou que já está nos autos (17/12/2026): a Secretaria confere e dá o destino. */
export default async function PaginaInfancia() {
  const u = await requireUser();
  if (!(await redeLigada())) {
    return <main className="pagina"><CabPagina titulo="Infância e Juventude" sub="Comunicações da Rede de proteção." /><Vazio>Área desligada. Para ligar, escreva “sim” no campo “Comunicações da Rede (infância)” da aba Unidade da planilha.</Vazio></main>;
  }
  if (!(await podeVerInfancia(u))) {
    return <main className="pagina"><CabPagina titulo="Infância e Juventude" sub="Área restrita." /><Vazio>Só o juiz, a assessoria dele, as chefias e os servidores veem as comunicações da Rede.</Vazio></main>;
  }
  const eu = await perfil(u), cadastra = eu.magistrado || eu.chefia;
  const [lista, agentes] = await Promise.all([seguro(getRede()), cadastra ? seguro(getAgentes()) : null]);
  const em = (...s: SitRede[]) => (lista || []).filter((c) => s.includes(c.sit));
  const aba = (id: string, titulo: string, l: Comunicacao[], resumo: string, nada: string, alerta?: string): AbaPaisagem =>
    ({ id, titulo, n: l.length, resumo: l.length ? resumo : nada, alerta, conteudo: <>{l.slice(0, 80).map(({ email: _e, ...c }) => <ItemRede key={c.id} c={c} />)}</> });
  const nova = em("nova").sort((a, b) => Number(b.alerta) - Number(a.alerta)), n = nova.filter((c) => c.alerta).length, gab = em("gabinete");
  return (
    <main className="pagina">
      <AtualizarSozinha />
      <CabPagina titulo="Infância e Juventude" sub="O que a Rede de proteção avisou que já está nos autos. Confira o documento e dê o destino." />
      {!lista ? <Vazio tom="erro">Não foi possível ler as comunicações agora. Tente de novo em um minuto.</Vazio> : (
        <AbasPaisagem rotulo="Comunicações da Rede" inicial={eu.magistrado && gab.length ? "gabinete" : nova.length ? "conferir" : ""} abas={[
          aba("conferir", "Para conferir", nova, "Avisos que chegaram", "Nada a conferir.", n ? `${n} alerta${n > 1 ? "s" : ""}` : undefined),
          aba("gabinete", "Com o gabinete", gab, "Conferidas, na mesa do juiz", "Nada com o gabinete."),
          aba("secretaria", "Secretaria cumpre", em("secretaria"), "Sem passar pelo juiz", "Nada a cumprir."),
          aba("devolvidas", "Devolvidas à Rede", em("devolvida"), "Documento não localizado", "Nenhuma."),
          aba("encerradas", "Encerradas", em("ciencia", "encerrada"), "Concluídas e só ciência", "Nenhuma ainda."),
        ]} />
      )}
      {cadastra && (agentes ? <AgentesRede agentes={agentes} /> : <Vazio tom="erro">Não foi possível ler o cadastro dos agentes agora.</Vazio>)}
    </main>
  );
}
