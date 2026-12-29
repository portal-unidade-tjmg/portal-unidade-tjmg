import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { COMARCA_DAQUI, PLANTAO_URL, acessoPlantao, getListasPlantao, mesmaPessoa } from "@/lib/plantao-expedientes";
import { TituloPagina } from "@/components/TituloPagina";
import { Vazio } from "@/components/Vazio";
import { FormPlantao } from "./FormPlantao";

export const metadata: Metadata = { title: "Novo expediente · Plantão" };
export const dynamic = "force-dynamic";

/** Novo expediente do plantão : o Portal grava na planilha do plantão, pela ação "plantao" do Apps Script. */
export default async function NovoExpediente() {
  const u = await requireUser();
  const a = await acessoPlantao(u);
  const cab = <TituloPagina etq="Plantão" a="Novo expediente" b="do plantão." />;
  if (!a.naEscala) return <main className="pagina">{cab}<Vazio>Só quem está na escala do plantão lança expediente.</Vazio></main>;
  const listas = await getListasPlantao();
  if (!listas) {
    return (
      <main className="pagina">
        {cab}
        <Vazio tom="erro">O Portal ainda não consegue gravar na planilha do plantão. Por enquanto, lance direto na planilha.</Vazio>
        <p className="pl-pe"><a href={PLANTAO_URL} target="_blank" rel="noopener noreferrer">Abrir a planilha</a> · <Link href="/plantao">Voltar ao plantão</Link></p>
      </main>
    );
  }
  const acha = (l: string[]) => l.find((n) => a.nomes.some((x) => mesmaPessoa(n, x))) || "";
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return (
    <main className="pagina">
      {cab}
      <p className="aud-sub">O lançamento vai para a planilha do plantão, na primeira linha livre, e aparece para as outras comarcas como qualquer outro. As opções são as mesmas das setas da planilha.</p>
      <FormPlantao listas={listas} hoje={hoje} comarca={COMARCA_DAQUI} euServidor={acha(listas.servidor)} euMagistrado={a.juiz ? acha(listas.magistrado) : ""} />
    </main>
  );
}
