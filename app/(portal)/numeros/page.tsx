import { seguro } from "@/lib/seguro";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { getNumeros, painelTJMG, rotuloMes } from "@/lib/numeros";
import { Grafico } from "@/components/Grafico";
import { Indicadores } from "@/components/Indicadores";
import { Vazio } from "@/components/Vazio";
import { IconeExterno } from "@/components/icones";
import { BarrasMes } from "@/components/BarrasMes";
import { getAssinados, getFila } from "@/lib/dados";
import { perfil } from "@/lib/papel";
import { addDays, ymd } from "@/lib/datas";
import { CabPagina } from "@/components/CabPagina";
import { getUnidade } from "@/lib/unidade";

export const metadata: Metadata = { title: "Números da comarca" };

const fmt = (n: number) => n.toLocaleString("pt-BR");
const COR = { azul: "#2B5FB0", ouro: "#D9A80F" };

export default async function Numeros() {
  const user = await requireUser();
  const un = await getUnidade();
  const lido = await seguro(getNumeros());
  const { meses, exemplo } = lido || { meses: [], exemplo: false };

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
  const doze = meses.slice(-12);
  const rot12 = doze.map((m) => rotuloMes(m.mes));
  type Campo = "pendentes" | "pendentesLiquidos" | "conclusosDecisao" | "conclusosJulgamento" | "casosNovos" | "julgados" | "baixados" | "suspensos";
  const umAno = meses[meses.length - 13];
  const emUmAno = (c: Campo) => {
    if (!umAno?.[c]) return "no fim do mês";
    const v = (u[c] / umAno[c] - 1) * 100;
    return `${v >= 0 ? "subiu" : "caiu"} ${Math.abs(v).toFixed(1).replace(".", ",")}% em um ano`;
  };
  const soma = (c: Campo) => doze.reduce((t, m) => t + m[c], 0);
  const nMeses = doze.length >= 12 ? "Últimos 12 meses" : `Últimos ${doze.length} meses`;
  const saldo = soma("baixados") - soma("casosNovos");

  // Quadro das assinaturas: a fila é de todos; o que já foi assinado, só do magistrado (como na aba Assinaturas).
  const p = await perfil(user);
  const [fila, assinados] = await Promise.all([seguro(getFila()), p.magistrado ? seguro(getAssinados(30)) : Promise.resolve(null)]);
  const hoje = ymd();
  const dias30 = Array.from({ length: 30 }, (_, k) => addDays(hoje, k - 29));
  const porDia = dias30.map((d) => (assinados || []).filter((a) => a.dia === d).length);
  const rotDia = dias30.map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`);
  const naSemana = porDia.slice(-7).reduce((t, v) => t + v, 0);

  return (
    <main className="pagina">
      <CabPagina titulo="Números do TJMG" sub={<>{un.comarca ? `Comarca de ${un.comarca}. ` : ""}Mês de referência: <b>{rotuloMes(u.mes, true)}</b>. A coleta é automática, uma vez por semana.</>}>
        <a href={painelTJMG(un.comarca)} target="_blank" rel="noopener noreferrer" className="btn btn-linha">Painel do TJMG <IconeExterno size={15} /></a>
      </CabPagina>
      {exemplo && <p className="aviso-exemplo">Dados de exemplo: a planilha ainda não foi ligada ao portal.</p>}
      <div className="pag-abas">
        {/* Grade fixa de quadros (29/12/2026): quatro colunas no computador, duas no tablet, uma no celular. Só o que tem dado real. */}
        <div className="ng">
          <section className="ng-q ng-abre" aria-labelledby="ng-t-acervo">
            <div className="ng-topo">
              <div><h2 id="ng-t-acervo" className="ng-rot">Acervo pendente</h2><p className="ng-num">{fmt(u.pendentes)}</p><p className="ng-leg">{emUmAno("pendentes")}</p></div>
              <div className="ng-dir"><p className="ng-leg">Pendentes líquidos</p><p className="ng-med">{fmt(u.pendentesLiquidos)}</p><p className="ng-leg">{emUmAno("pendentesLiquidos")}</p></div>
            </div>
            <BarrasMes rotulos={rot} valores={ini.map((m) => m.julgados)} legenda="Julgados por mês" unidade="julgados" />
          </section>

          <section className="ng-q ng-dec" aria-labelledby="ng-t-dec">
            <h2 id="ng-t-dec" className="ng-rot">Conclusos para decisão</h2>
            <p className="ng-num">{fmt(u.conclusosDecisao)}</p><p className="ng-leg">{emUmAno("conclusosDecisao")}</p>
            <BarrasMes rotulos={rot12} valores={doze.map((m) => m.conclusosDecisao)} legenda="No fim de cada mês" unidade="conclusos" />
          </section>

          <section className="ng-q ng-jul" aria-labelledby="ng-t-jul">
            <h2 id="ng-t-jul" className="ng-rot">Conclusos para julgamento</h2>
            <p className="ng-num">{fmt(u.conclusosJulgamento)}</p><p className="ng-leg">{emUmAno("conclusosJulgamento")}</p>
            <BarrasMes rotulos={rot12} valores={doze.map((m) => m.conclusosJulgamento)} legenda="No fim de cada mês" unidade="conclusos" />
          </section>

          <section className="ng-q ng-linhas" aria-labelledby="ng-t-linhas">
            <h2 id="ng-t-linhas" className="ng-rot">Casos novos e baixados por mês</h2>
            <Grafico titulo="Nos últimos 24 meses" tipo="linha" altura={340} rotulos={rot} series={[{ nome: "Baixados", cor: COR.azul, valores: ini.map((m) => m.baixados) }, { nome: "Casos novos", cor: COR.ouro, valores: ini.map((m) => m.casosNovos) }]} />
            <details className="ng-det">
              <summary>Ver a tabela mês a mês</summary>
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
            </details>
          </section>

          <section className="ng-q ng-doze" aria-labelledby="ng-t-doze">
            <h2 id="ng-t-doze" className="ng-rot">{nMeses}</h2>
            <ul className="ng-lista">
              <li><span>Casos novos</span><b>{fmt(soma("casosNovos"))}</b></li>
              <li><span>Julgados</span><b>{fmt(soma("julgados"))}</b></li>
              <li><span>Baixados</span><b>{fmt(soma("baixados"))}</b></li>
            </ul>
            <p className={`ng-selo${saldo < 0 ? " neg" : ""}`}>{fmt(Math.abs(saldo))} {saldo >= 0 ? "baixados a mais que casos novos" : "casos novos a mais que baixados"}</p>
          </section>

          <section className="ng-q ng-susp" aria-labelledby="ng-t-susp">
            <h2 id="ng-t-susp" className="ng-rot">Suspensos</h2>
            <p className="ng-med">{fmt(u.suspensos)}</p>
            <p className="ng-leg">{u.pendentes ? `${((u.suspensos / u.pendentes) * 100).toFixed(1).replace(".", ",")}% do acervo pendente` : "no fim do mês"}</p>
            <div className="ng-trilho" aria-hidden="true"><div style={{ width: `${u.pendentes ? Math.min(100, (u.suspensos / u.pendentes) * 100) : 0}%` }} /></div>
          </section>

          <section className="ng-q ng-ass" aria-labelledby="ng-t-ass">
            <h2 id="ng-t-ass" className="ng-rot">Assinaturas</h2>
            {fila ? <><p className="ng-num">{fila.pedidos.length}</p><p className="ng-leg">na fila agora{fila.pedidos.some((x) => x.prioridade <= 2) ? `, ${fila.pedidos.filter((x) => x.prioridade <= 2).length} urgentes` : ""}</p></> : <p className="ng-leg">Não foi possível ler a fila agora.</p>}
            {assinados && (
              <>
                <dl className="ng-fatos">
                  <div><dt>Assinados hoje</dt><dd>{porDia[29]}</dd></div>
                  <div><dt>Em 7 dias</dt><dd>{naSemana}</dd></div>
                  <div><dt>Em 30 dias</dt><dd>{assinados.length}</dd></div>
                </dl>
                <BarrasMes rotulos={rotDia} valores={porDia} legenda="Assinados por dia" unidade="assinados" destaque={29} />
              </>
            )}
            <Link href="/assinaturas" className="ng-ir">Abrir a fila</Link>
          </section>
        </div>
        <p className="muted num-fonte">
          Fonte: TJMG, “TJ em números – Estatísticas da 1ª Instância”, aba Gestão processual, filtro Comarca = {un.comarca || "(nome da comarca)"}.
          Casos novos, julgados e baixados são do mês; os demais, a posição no fim do mês. {u.coletadoEm && `Última coleta: ${u.coletadoEm}.`}{" "}
          O quadro Assinaturas vem do próprio Portal. <Link href="/numeros/registrar">Registrar mês</Link>
        </p>
        <Indicadores meses={meses.map((m) => ({ ...m, rot: rotuloMes(m.mes) }))} />
      </div>
    </main>
  );
}
