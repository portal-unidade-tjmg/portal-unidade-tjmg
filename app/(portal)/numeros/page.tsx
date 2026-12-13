import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { getNumeros, painelTJMG, rotuloMes, soma12, type MesNumeros } from "@/lib/numeros";
import { Grafico } from "@/components/Grafico";
import { Vazio } from "@/components/Vazio";
import { IconeExterno } from "@/components/icones";
import { getUnidade } from "@/lib/unidade";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Números da comarca" };

const fmt = (n: number) => n.toLocaleString("pt-BR");
const COR = { petrol: "#2e3832", taupe: "#a8927f", azul: "#6d7f9b" };

function Variacao({ atual, antes, rotulo, menosEhMelhor }: { atual: number; antes?: number; rotulo: string; menosEhMelhor?: boolean }) {
  if (antes === undefined) return null;
  const d = atual - antes;
  if (d === 0) return <span className="var neutra">igual {rotulo}</span>;
  const bom = menosEhMelhor ? d < 0 : d > 0;
  const pct = antes ? Math.abs((d / antes) * 100) : 0;
  return (
    <span className={`var ${bom ? "boa" : "ruim"}`}>
      {d > 0 ? "▲" : "▼"} {fmt(Math.abs(d))}
      {pct >= 0.1 ? ` (${pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%)` : ""} {rotulo}
    </span>
  );
}

function Cartao({ rotulo, valor, detalhe, children }: { rotulo: string; valor: string; detalhe: string; children?: React.ReactNode }) {
  return (
    <div className="num-cartao">
      <span className="num-rot">{rotulo}</span>
      <span className="num-val tn">{valor}</span>
      <span className="num-det">{detalhe}</span>
      {children && <span className="num-vars">{children}</span>}
    </div>
  );
}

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
  const ant: MesNumeros | undefined = meses[i - 1];
  const anoAntes: MesNumeros | undefined = meses.find((m) => m.mes === `${Number(u.mes.slice(0, 4)) - 1}${u.mes.slice(4)}`);
  const inicio = meses[0];
  const novos12 = soma12(meses, i, "casosNovos");
  const julg12 = soma12(meses, i, "julgados");
  const baix12 = soma12(meses, i, "baixados");
  const iad = novos12.soma ? (baix12.soma / novos12.soma) * 100 : 0;
  const periodo12 = `${rotuloMes(meses[Math.max(0, i - 11)].mes)} a ${rotuloMes(u.mes)}`;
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

      <section className="num-grade" aria-label="Situação atual">
        <Cartao rotulo="Acervo pendente" valor={fmt(u.pendentes)} detalhe={`fim de ${rotuloMes(u.mes)}`}>
          <Variacao atual={u.pendentes} antes={ant?.pendentes} rotulo="no mês" menosEhMelhor />
          {anoAntes ? (
            <Variacao atual={u.pendentes} antes={anoAntes.pendentes} rotulo="em 12 meses" menosEhMelhor />
          ) : (
            <Variacao atual={u.pendentes} antes={inicio.pendentes} rotulo={`desde ${rotuloMes(inicio.mes)}`} menosEhMelhor />
          )}
        </Cartao>
        <Cartao rotulo="Pendentes líquidos" valor={fmt(u.pendentesLiquidos)} detalhe={`sem suspensos e arq. provisórios (${fmt(u.suspensos)})`}>
          <Variacao atual={u.pendentesLiquidos} antes={ant?.pendentesLiquidos} rotulo="no mês" menosEhMelhor />
        </Cartao>
        <Cartao rotulo="Conclusos para decisão" valor={fmt(u.conclusosDecisao)} detalhe={`fim de ${rotuloMes(u.mes)}`}>
          <Variacao atual={u.conclusosDecisao} antes={ant?.conclusosDecisao} rotulo="no mês" menosEhMelhor />
        </Cartao>
        <Cartao rotulo="Conclusos para julgamento" valor={fmt(u.conclusosJulgamento)} detalhe={`fim de ${rotuloMes(u.mes)}`}>
          <Variacao atual={u.conclusosJulgamento} antes={ant?.conclusosJulgamento} rotulo="no mês" menosEhMelhor />
        </Cartao>
        <Cartao rotulo="Casos novos" valor={fmt(novos12.soma)} detalhe={`${periodo12} · ${fmt(u.casosNovos)} no último mês`} />
        <Cartao rotulo="Julgados" valor={fmt(julg12.soma)} detalhe={`${periodo12} · ${fmt(u.julgados)} no último mês`} />
        <Cartao rotulo="Baixados" valor={fmt(baix12.soma)} detalhe={`${periodo12} · ${fmt(u.baixados)} no último mês`} />
        <Cartao
          rotulo="Atendimento à demanda"
          valor={`${iad.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
          detalhe={`baixados ÷ casos novos, ${periodo12}. Acima de 100% o acervo diminui.`}
        />
      </section>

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
