import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { getNumeros, painelTJMG, rotuloMes } from "@/lib/numeros";
import { Grafico } from "@/components/Grafico";
import { Indicadores } from "@/components/Indicadores";
import { Vazio } from "@/components/Vazio";
import { IconeExterno } from "@/components/icones";
import { getUnidade } from "@/lib/unidade";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Números da comarca" };

const fmt = (n: number) => n.toLocaleString("pt-BR");
const COR = { petrol: "#2e3832", taupe: "#a8927f", azul: "#6d7f9b" };

export default async function Numeros() {
  await requireUser();
  const un = await getUnidade();
  const { meses, exemplo } = await getNumeros();

  if (!meses.length) {
    return (
      <main className="pagina">
        <TituloPagina etq="Números" a="Números" b="do TJMG." />
        <Vazio tom="neutro">Os números do TJMG ainda não foram carregados.</Vazio>
      </main>
    );
  }

  const i = meses.length - 1;
  const u = meses[i];
  const rot = meses.map((m) => rotuloMes(m.mes));

  return (
    <main className="pagina">
      <div className="sec-topo">
        <div>
          <TituloPagina etq="Números" a="Números" b="do TJMG." />
          <p className="sub">
            Comarca de {un.comarca || "—"} no painel “Estatísticas da 1ª Instância” do TJMG. Mês de referência:{" "}
            <b>{rotuloMes(u.mes, true)}</b>. A coleta é automática, uma vez por semana.
          </p>
        </div>
        <a href={painelTJMG(un.comarca)} target="_blank" rel="noopener noreferrer" className="btn btn-linha">
          Painel do TJMG <IconeExterno size={15} />
        </a>
      </div>

      {exemplo && <p className="aviso-exemplo">Dados de exemplo: a planilha ainda não foi ligada ao portal.</p>}

      <Indicadores meses={meses.map((m) => ({ ...m, rot: rotuloMes(m.mes) }))} />

      <section className="num-graficos">
        <Grafico
          titulo="Acervo no fim de cada mês"
          tipo="linha"
          rotulos={rot}
          series={[
            { nome: "Pendentes", cor: COR.petrol, valores: meses.map((m) => m.pendentes) },
            { nome: "Pendentes líquidos", cor: COR.taupe, valores: meses.map((m) => m.pendentesLiquidos) },
          ]}
        />
        <Grafico
          titulo="Entradas e saídas por mês"
          tipo="barras"
          rotulos={rot}
          series={[
            { nome: "Casos novos", cor: COR.taupe, valores: meses.map((m) => m.casosNovos) },
            { nome: "Julgados", cor: COR.azul, valores: meses.map((m) => m.julgados) },
            { nome: "Baixados", cor: COR.petrol, valores: meses.map((m) => m.baixados) },
          ]}
        />
        <Grafico
          titulo="Processos conclusos no fim de cada mês"
          tipo="linha"
          zero
          rotulos={rot}
          series={[
            { nome: "Para decisão", cor: COR.petrol, valores: meses.map((m) => m.conclusosDecisao) },
            { nome: "Para julgamento", cor: COR.taupe, valores: meses.map((m) => m.conclusosJulgamento) },
          ]}
        />
      </section>

      <section className="hist-bloco">
        <h2>Mês a mês</h2>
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
      </section>
    </main>
  );
}
