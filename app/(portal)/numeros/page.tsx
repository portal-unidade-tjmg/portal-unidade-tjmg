import { seguro } from "@/lib/seguro";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { getNumeros, painelTJMG, rotuloMes } from "@/lib/numeros";
import { Grafico } from "@/components/Grafico";
import { Indicadores } from "@/components/Indicadores";
import { Vazio } from "@/components/Vazio";
import { IconeCalendario, IconeExterno } from "@/components/icones";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { CabPagina } from "@/components/CabPagina";
import { getUnidade } from "@/lib/unidade";

export const metadata: Metadata = { title: "Números da comarca" };

const fmt = (n: number) => n.toLocaleString("pt-BR");
const COR = { petrol: "#2e3832", taupe: "#a8927f", azul: "#6d7f9b" };

export default async function Numeros() {
  await requireUser();
  const lido = await seguro(getNumeros());
  const { meses, exemplo } = lido || { meses: [], exemplo: false };
  const un = await getUnidade();

  if (!meses.length) {
    return (
      <main className="pagina">
        <CabPagina titulo="Números do TJMG" sub={un.comarca ? `Comarca de ${un.comarca}.` : ""} />
        {lido ? <Vazio tom="neutro">Os números do TJMG ainda não foram carregados.</Vazio> : <Vazio tom="erro">Não foi possível ler os números agora. Tente de novo em um minuto.</Vazio>}
      </main>
    );
  }

  const u = meses[meses.length - 1];
  const ini = meses.slice(-24);
  const rot = ini.map((m) => rotuloMes(m.mes));
  type Campo = "pendentes" | "pendentesLiquidos" | "conclusosDecisao" | "conclusosJulgamento" | "casosNovos" | "julgados" | "baixados";
  const graf = (titulo: string, tipo: "linha" | "barras", c: [string, Campo, string][]) => (
    <div className="ap-c"><Grafico titulo={titulo} tipo={tipo} zero={tipo === "barras"} rotulos={rot} series={c.map(([nome, k, cor]) => ({ nome, cor, valores: ini.map((m) => m[k]) }))} /></div>
  );
  const umAno = meses[meses.length - 13];
  const emUmAno = (c: Campo) => {
    if (!umAno?.[c]) return "no fim do mês";
    const v = (u[c] / umAno[c] - 1) * 100;
    return `${v >= 0 ? "Subiu" : "Caiu"} ${Math.abs(v).toFixed(1).replace(".", ",")}% em um ano`;
  };
  const soma = (c: Campo) => meses.slice(-12).reduce((t, m) => t + m[c], 0);
  const doze = meses.length >= 12 ? "Nos últimos 12 meses" : `Nos últimos ${meses.length} meses`;
  const abas: AbaPaisagem[] = [
    { id: "acervo", titulo: "Acervo pendente", n: u.pendentes, resumo: emUmAno("pendentes"), conteudo: graf("Acervo no fim de cada mês", "linha", [["Pendentes", "pendentes", COR.petrol], ["Pendentes líquidos", "pendentesLiquidos", COR.taupe]]) },
    { id: "liquidos", titulo: "Pendentes líquidos", n: u.pendentesLiquidos, resumo: emUmAno("pendentesLiquidos"), conteudo: graf("Pendentes líquidos no fim de cada mês", "linha", [["Pendentes líquidos", "pendentesLiquidos", COR.petrol]]) },
    { id: "decisao", titulo: "Conclusos para decisão", n: u.conclusosDecisao, sempre: true, resumo: emUmAno("conclusosDecisao"), conteudo: graf("Conclusos para decisão", "linha", [["Para decisão", "conclusosDecisao", COR.petrol]]) },
    { id: "julgamento", titulo: "Conclusos para julgamento", n: u.conclusosJulgamento, sempre: true, resumo: emUmAno("conclusosJulgamento"), conteudo: graf("Conclusos para julgamento", "linha", [["Para julgamento", "conclusosJulgamento", COR.petrol]]) },
    { id: "novos", titulo: "Casos novos", n: soma("casosNovos"), resumo: doze, conteudo: graf("Casos novos e baixados por mês", "barras", [["Casos novos", "casosNovos", COR.taupe], ["Baixados", "baixados", COR.petrol]]) },
    { id: "julgados", titulo: "Julgados", n: soma("julgados"), resumo: doze, conteudo: graf("Julgados por mês", "barras", [["Julgados", "julgados", COR.azul]]) },
    { id: "baixados", titulo: "Baixados", n: soma("baixados"), resumo: doze, conteudo: graf("Baixados por mês", "barras", [["Baixados", "baixados", COR.petrol]]) },
    { id: "mes-a-mes", titulo: "Mês a mês", valor: <IconeCalendario size={36} />, resumo: "A tabela completa", conteudo: <div className="ap-c">
        <div className="hist-tabela-wrap">
          <table className="hist-tabela num-tabela">
            <thead>
              <tr>
                <th scope="col">Mês</th>
                <th scope="col">Casos novos</th>
                <th scope="col">Julgados</th>
                <th scope="col">Baixados</th>
                <th scope="col">Pendentes</th>
                <th scope="col">Pend. líquidos</th>
                <th scope="col">Suspensos</th>
                <th scope="col">Concl. decisão</th>
                <th scope="col">Concl. julgamento</th>
              </tr>
            </thead>
            <tbody>
              {[...meses].reverse().map((m) => (
                <tr key={m.mes}>
                  <td>{rotuloMes(m.mes)}</td>
                  <td className="tn">{fmt(m.casosNovos)}</td>
                  <td className="tn">{fmt(m.julgados)}</td>
                  <td className="tn">{fmt(m.baixados)}</td>
                  <td className="tn">{fmt(m.pendentes)}</td>
                  <td className="tn">{fmt(m.pendentesLiquidos)}</td>
                  <td className="tn">{fmt(m.suspensos)}</td>
                  <td className="tn">{fmt(m.conclusosDecisao)}</td>
                  <td className="tn">{fmt(m.conclusosJulgamento)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted num-fonte">
          Fonte: TJMG, “TJ em números – Estatísticas da 1ª Instância”, aba Gestão processual, filtro Comarca = {un.comarca || "(nome da comarca)"}.
          Casos novos, julgados e baixados são do mês; os demais, a posição no fim do mês. {u.coletadoEm && `Última coleta: ${u.coletadoEm}.`}{" "}
          <Link href="/numeros/registrar">Registrar mês</Link>
        </p>
    </div> },
  ];

  return (
    <main className="pagina">
      <CabPagina titulo="Números do TJMG" sub={<>{un.comarca ? `Comarca de ${un.comarca}. ` : ""}Mês de referência: <b>{rotuloMes(u.mes, true)}</b>. A coleta é automática, uma vez por semana.</>}>
        <a href={painelTJMG(un.comarca)} target="_blank" rel="noopener noreferrer" className="btn btn-linha">Painel do TJMG <IconeExterno size={15} /></a>
      </CabPagina>
      {exemplo && <p className="aviso-exemplo">Dados de exemplo: a planilha ainda não foi ligada ao portal.</p>}
      <div className="pag-abas">
        <AbasPaisagem abas={abas} rotulo="Indicadores do TJMG" />
        <Indicadores meses={meses.map((m) => ({ ...m, rot: rotuloMes(m.mes) }))} />
      </div>
    </main>
  );
}
