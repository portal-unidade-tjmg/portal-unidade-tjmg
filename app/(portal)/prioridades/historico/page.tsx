import { seguro } from "@/lib/seguro";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { getPrioridades, janela } from "@/lib/oab";
import { pedidosAvulsos } from "@/lib/despachos";
import { monthName } from "@/lib/datas";
import { Vazio } from "@/components/Vazio";
import { chaveAvulsa, chaveMensal, encerrada, getTarefas, SITUACOES, tarefaDe, type Tarefa } from "@/lib/tarefas";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Histórico das prioridades da OAB" };
export const dynamic = "force-dynamic";

function nomeMes(aaaamm: string) {
  const [a, m] = aaaamm.split("-").map(Number);
  return `${monthName(m)} de ${a}`;
}

type Linha = { processo: string; origem: string; advogado: string; t: Tarefa };

function Tabela({ linhas, vazio }: { linhas: Linha[]; vazio: string }) {
  if (!linhas.length) return <Vazio tom="neutro">{vazio}</Vazio>;
  return (
    <div className="hist-tabela-wrap">
      <table className="hist-tabela">
        <thead>
          <tr>
            <th scope="col">Processo</th>
            <th scope="col">Origem</th>
            <th scope="col">Setor</th>
            <th scope="col">Responsável</th>
            <th scope="col">Situação</th>
            <th scope="col">Última alteração</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, k) => (
            <tr key={k}>
              <td><span className="proc">{l.processo}</span><span className="muted hist-adv">{l.advogado}</span></td>
              <td>{l.origem}</td>
              <td>{l.t.setor || <span className="muted">Sem setor</span>}</td>
              <td>{l.t.responsavel || <span className="muted">Ninguém</span>}</td>
              <td><span className={`tarefa-sit s-${l.t.situacao}`}>{SITUACOES[l.t.situacao]}</span></td>
              <td className="muted">{l.t.em ? `${l.t.em}${l.t.por ? `, ${l.t.por}` : ""}` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function Historico({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await requireUser();
  const j = janela();
  const atual = `${j.ano}-${String(j.mes).padStart(2, "0")}`;
  const sp = await searchParams;
  const mes = /^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : atual;
  const lido = await seguro(Promise.all([getPrioridades(mes), pedidosAvulsos(mes), getTarefas()]));
  if (!lido) return <main className="pagina"><Vazio tom="erro">Não foi possível ler os pedidos agora. Tente de novo em um minuto.</Vazio></main>;
  const [{ itens, meses }, avulsos, tarefas] = lido;

  const linhas: Linha[] = [
    ...itens.map((p) => ({
      processo: p.numero,
      origem: `Formulário mensal, prioridade ${p.ordem}`,
      advogado: p.advogado,
      t: tarefaDe(tarefas, chaveMensal(mes, p.numero, p.email || p.oab || p.advogado)),
    })),
    ...avulsos.map((a) => ({
      processo: a.processo,
      origem: "Pedido avulso",
      advogado: a.advogado,
      t: tarefaDe(tarefas, chaveAvulsa(a.recebido, a.processo)),
    })),
  ];
  const finalizadas = linhas.filter((l) => encerrada(l.t.situacao));
  const pendentes = linhas.filter((l) => !encerrada(l.t.situacao)).sort((a, b) => (a.t.situacao === "pendente" ? -1 : 1) - (b.t.situacao === "pendente" ? -1 : 1));
  const lista = [...new Set([atual, ...meses])].sort().reverse();

  return (
    <main className="pagina">
      <div className="sec-topo">
        <div>
          <TituloPagina etq="OAB" a="Histórico" b="dos pedidos." />
          <p className="sub">Situação de cada processo indicado em {nomeMes(mes)}: o que foi finalizado e o que ainda está pendente.</p>
        </div>
        <Link href={`/prioridades${mes !== atual ? `?mes=${mes}` : ""}`} className="btn btn-linha">Voltar ao painel</Link>
      </div>

      <nav className="filtro" aria-label="Mês">
        {lista.map((m) => (
          <Link key={m} href={`/prioridades/historico?mes=${m}`} aria-current={m === mes ? "true" : undefined}>{nomeMes(m)}</Link>
        ))}
      </nav>

      <ul className="numeros numeros-plano" aria-label="Resumo">
        <li><div className="numero"><span className="numero-v tn">{linhas.length}</span><span className="numero-r">Processos no mês</span></div></li>
        <li><div className="numero"><span className="numero-v tn">{finalizadas.length}</span><span className="numero-r">Finalizados</span></div></li>
        <li><div className={`numero ${pendentes.length ? "alerta" : ""}`}><span className="numero-v tn">{pendentes.length}</span><span className="numero-r">Pendentes ou em andamento</span></div></li>
      </ul>

      <section className="hist-bloco">
        <h2>Pendentes e em andamento ({pendentes.length})</h2>
        <Tabela linhas={pendentes} vazio="Nenhum processo pendente neste mês." />
      </section>
      <section className="hist-bloco">
        <h2>Finalizados ({finalizadas.length})</h2>
        <Tabela linhas={finalizadas} vazio="Nenhum processo finalizado neste mês." />
      </section>
    </main>
  );
}
