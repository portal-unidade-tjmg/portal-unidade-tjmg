import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import { getModelos } from "@/lib/unidade";
import { Cartoes } from "@/components/Cartoes";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Modelos" };

export default async function Modelos() {
  const modelos = await getModelos();
  await requireUser();
  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Modelos" a="Modelos" b="de documentos." />
        <p className="sub">
          Use sempre o modelo desta página. Os arquivos ficam no Google Drive do gabinete: quando um modelo é atualizado, a versão nova já vale.
        </p>
      </div>
      <Cartoes
        itens={modelos.map((m) => ({
          chave: m.sigla,
          sigla: m.sigla,
          nome: m.nome,
          desc: m.desc,
          url: m.url || undefined,
          atualizado: m.atualizado,
          pendente: m.url ? undefined : "Pasta ainda não vinculada",
        }))}
      />
      <p className="muted" style={{ fontSize: 14 }}>Sugestão de modelo novo: fale com o gabinete.</p>
    </main>
  );
}
