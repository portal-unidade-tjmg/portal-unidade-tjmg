import type { Metadata } from "next";
import { requireUser } from "@/lib/user";
import { demoMode } from "@/lib/config";
import { DESPACHO_MINUTOS, diasSemPresencial, horariosExemplo, horariosLivres } from "@/lib/despachos";
import { Vazio } from "@/components/Vazio";
import { FormAgendarInterno } from "./Form";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Agendar despacho para advogado" };
export const dynamic = "force-dynamic";

export default async function AgendarDespachoInterno() {
  await requireUser();
  const horariosTodos = demoMode ? horariosExemplo() : await horariosLivres();
  const restricoes = await diasSemPresencial();
  const semPresencial = restricoes.filter((d) => d.alcance === "video").map((d) => d.data);
  const semAtendimento = new Set(restricoes.filter((d) => d.alcance === "nada").map((d) => d.data));
  const fDia = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const horarios = horariosTodos === null ? null : horariosTodos.filter((h) => !semAtendimento.has(fDia(h)));
  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Despachos" a="Agendar" b="para um advogado." />
        <p className="sub">
          Para quando o advogado pede o despacho pelo balcão, telefone ou e-mail: a equipe escolhe um horário livre na
          agenda do Juízo e informa os dados dele. O advogado recebe a confirmação por e-mail — são {DESPACHO_MINUTOS} minutos
          por despacho, de segunda a sexta, das 13h às 17h. Vale a mesma regra da área da advocacia: um despacho marcado por advogado.
        </p>
      </div>
      {horarios === null ? (
        <Vazio tom="erro">Não foi possível consultar a agenda agora. Tente de novo em alguns minutos.</Vazio>
      ) : (
        <FormAgendarInterno horarios={horarios} semPresencial={semPresencial} />
      )}
    </main>
  );
}
