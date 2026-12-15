import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { getPrioridades, janela } from "@/lib/oab";
import { pedidosAvulsos } from "@/lib/despachos";
import { monthName } from "@/lib/datas";
import { Vazio } from "@/components/Vazio";
import { separarHipotese } from "@/lib/hipoteses";
import { TarefaControle } from "@/components/TarefaControle";
import { nomeCadastrado } from "@/lib/acessos";
import { perfil } from "@/lib/papel";
import { chaveAvulsa, chaveMensal, getTarefas, nomesEquipe, SETORES, tarefaDe, type Tarefa, encerrada } from "@/lib/tarefas";
import { TituloPagina } from "@/components/TituloPagina";

export const dynamic = "force-dynamic";

const FILTROS = { abertas: "Em aberto", finalizadas: "Finalizadas", todas: "Todas" } as const;
type Filtro = keyof typeof FILTROS;

function passa(t: Tarefa, filtro: Filtro, setor: string) {
  if (filtro === "abertas" && encerrada(t.situacao)) return false;
  if (filtro === "finalizadas" && !encerrada(t.situacao)) return false;
  if (setor === "sem" && t.setor) return false;
  if (setor && setor !== "sem" && t.setor !== setor) return false;
  return true;
}

export const metadata: Metadata = { title: "Prioridades OAB" };

const ROTULO: Record<number, string> = { 1: "Baixa", 2: "Moderada", 3: "Alta", 4: "Muito alta", 5: "Crítica" };

function nomeMes(aaaamm: string) {
  const [a, m] = aaaamm.split("-").map(Number);
  return `${monthName(m)} de ${a}`;
}

export default async function Prioridades({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; ver?: string; setor?: string }>;
}) {
  const u = await requireUser();
  const j = janela();
  const atual = `${j.ano}-${String(j.mes).padStart(2, "0")}`;
  const sp = await searchParams;
  const mes = /^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : atual;
  const filtro: Filtro = sp.ver && sp.ver in FILTROS ? (sp.ver as Filtro) : "abertas";
  const setorSel = sp.setor === "sem" || (SETORES as readonly string[]).includes(sp.setor || "") ? sp.setor! : "";
  const [{ itens: todosItens, exemplo, meses }, todosAvulsos, tarefas, equipe, eu, pf] = await Promise.all([
    getPrioridades(mes),
    pedidosAvulsos(mes),
    getTarefas(),
    nomesEquipe(),
    nomeCadastrado(u.email),
    perfil(u),
  ]);
  const meuNome = eu || u.name;
  const mensais = todosItens.map((p) => {
    const t = tarefaDe(tarefas, chaveMensal(mes, p.numero, p.email || p.oab || p.advogado));
    // sem setor definido pela equipe, vale o que o advogado indicou
    return { p, t: !t.setor && p.responsavel ? { ...t, setor: p.responsavel } : t };
  });
  const avs = todosAvulsos.map((a) => ({ a, t: tarefaDe(tarefas, chaveAvulsa(a.recebido, a.processo)) }));
  const todas = [...mensais.map((x) => x.t), ...avs.map((x) => x.t)];
  const conta = (s: string) => todas.filter((t) => t.situacao === s).length;
  const itens = mensais.filter((x) => passa(x.t, filtro, setorSel));
  const avulsos = avs.filter((x) => passa(x.t, filtro, setorSel));
  const link = (o: { ver?: string; setor?: string }) => {
    const q = new URLSearchParams();
    if (mes !== atual) q.set("mes", mes);
    const ver = o.ver ?? filtro;
    if (ver !== "abertas") q.set("ver", ver);
    const st = o.setor ?? setorSel;
    if (st) q.set("setor", st);
    const str = q.toString();
    return `/prioridades${str ? `?${str}` : ""}`;
  };
  const controle = (chave: string, processo: string, t: Tarefa) => (
    <TarefaControle
      key={`${chave}|${t.movimentos}`}
      chave={chave}
      mes={mes}
      processo={processo}
      setor={t.setor}
      responsavel={t.responsavel}
      situacao={t.situacao}
      por={t.por}
      em={t.em}
      equipe={equipe}
      eu={meuNome}
      magistrado={pf.magistrado}
    />
  );

  return (
    <main className="pagina">
      <div className="sec-topo">
        <div>
          <TituloPagina etq="OAB" a="Pedidos" b="da advocacia." />
          <p className="sub">
            Processos indicados pela advocacia em {nomeMes(mes)}, do mais urgente para o menos urgente.{" "}
            {mes === atual && (j.aberto ? `Envio aberto até ${j.fechaEm}.` : `Envio encerrado em ${j.fechaEm}.`)}
          </p>
        </div>
        <div className="sec-acoes">
          <Link href={`/prioridades/historico?mes=${mes}`} className="btn btn-linha">Histórico por mês</Link>
          <Link href="/oab" className="btn btn-linha" target="_blank">Página dos advogados</Link>
        </div>
      </div>

      {meses.length > 1 && (
        <nav className="filtro" aria-label="Mês">
          {meses.slice(0, 6).map((m) => (
            <Link key={m} href={`/prioridades?mes=${m}`} aria-current={m === mes ? "true" : undefined}>
              {nomeMes(m)}
            </Link>
          ))}
        </nav>
      )}

      {exemplo && <p className="aviso-exemplo">Dados de exemplo: a planilha de respostas da OAB ainda não foi ligada ao portal.</p>}

      <ul className="numeros numeros-plano" aria-label="Resumo">
        <li><div className="numero"><span className="numero-v tn">{todas.length}</span><span className="numero-r">Processos no mês</span></div></li>
        <li><div className={`numero ${conta("pendente") ? "alerta" : ""}`}><span className="numero-v tn">{conta("pendente")}</span><span className="numero-r">Pendentes</span></div></li>
        <li><div className="numero"><span className="numero-v tn">{conta("andamento") + conta("urgencia")}</span><span className="numero-r">Em andamento{conta("urgencia") ? ` · ${conta("urgencia")} com urgência concreta` : ""}</span></div></li>
        <li><div className="numero"><span className="numero-v tn">{conta("finalizado") + conta("sem_prioridade") + conta("ordem_prioridades")}</span><span className="numero-r">Finalizados{conta("sem_prioridade") ? ` · ${conta("sem_prioridade")} sem prioridade legal` : ""}</span></div></li>
      </ul>

      <div className="tarefa-filtros">
        <nav className="filtro" aria-label="Situação">
          {(Object.keys(FILTROS) as Filtro[]).map((f) => (
            <Link key={f} href={link({ ver: f })} aria-current={f === filtro ? "true" : undefined}>{FILTROS[f]}</Link>
          ))}
        </nav>
        <nav className="filtro" aria-label="Setor">
          <Link href={link({ setor: "" })} aria-current={!setorSel ? "true" : undefined}>Todos os setores</Link>
          {SETORES.map((st) => (
            <Link key={st} href={link({ setor: st })} aria-current={st === setorSel ? "true" : undefined}>{st}</Link>
          ))}
          <Link href={link({ setor: "sem" })} aria-current={setorSel === "sem" ? "true" : undefined}>Sem setor</Link>
        </nav>
      </div>


      {avulsos.length > 0 && (
        <section className="prior-avulsos">
          <h2>Pedidos avulsos ({avulsos.length})</h2>
          <p className="muted">Enviados pela área de despacho, a qualquer dia do mês, mais recentes primeiro.</p>
          <ol className="prior-lista">
            {avulsos.map(({ a, t }, k) => (
              <li key={k} className={`prior avulso s-${t.situacao}`}>
                <div className="prior-urg">
                  <b>Avulso</b>
                  <span className="tn">{a.recebido.slice(0, 5)}</span>
                </div>
                <div className="prior-corpo">
                  <div className="prior-topo">
                    <span className="proc">{a.processo}</span>
                    {separarHipotese(a.motivo).hipotese && <span className="tag-legal">{separarHipotese(a.motivo).hipotese}</span>}
                    {a.despacho && a.despacho !== "não" && <span className="tag-despacho">Despacho em {a.despacho}</span>}
                  </div>
                  <p className="prior-just">{separarHipotese(a.motivo).texto}</p>
                  <p className="prior-meta muted">
                    {a.advogado}{a.oab ? `, OAB ${a.oab.replace(/^oab\s*/i, "")}` : ""} · enviado em {a.recebido}
                    {a.telefone && <> · {a.telefone}</>}
                    {a.email && <> · <a href={`mailto:${a.email}`}>{a.email}</a></>}
                  </p>
                  {controle(chaveAvulsa(a.recebido, a.processo), a.processo, t)}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {avulsos.length > 0 && <h2 className="prior-sub">Indicações do formulário mensal</h2>}

      {itens.length === 0 ? (
        <Vazio tom="neutro">
          {todosItens.length === 0
            ? "Nenhuma indicação neste mês. Quando os advogados enviarem, os processos aparecem aqui."
            : "Nenhum processo com esse filtro."}
        </Vazio>
      ) : (
        <ol className="prior-lista">
          {itens.map(({ p, t }, k) => (
            <li key={k} className={`prior u${p.urgencia} s-${t.situacao}`}>
              <div className="prior-urg">
                <b className="tn">{p.urgencia || "–"}</b>
                <span>{ROTULO[p.urgencia] || "Sem nível"}</span>
              </div>
              <div className="prior-corpo">
                <div className="prior-topo">
                  <span className="proc">{p.numero}</span>
                  {p.responsavel && <span className={`tag-resp r-${p.responsavel.toLowerCase()}`} title="Indicado pelo advogado">{p.responsavel}</span>}
                  {p.legais.map((l) => <span key={l} className="tag-legal">{l}</span>)}
                </div>
                <p className="prior-just">{p.justificativa}</p>
                <p className="prior-meta muted">
                  {p.advogado}{p.oab ? `, OAB ${p.oab.replace(/^oab\s*/i, "")}` : ""} · prioridade {p.ordem} da lista · enviado em {p.recebido}
                  {p.email && <> · <a href={`mailto:${p.email}`}>{p.email}</a></>}
                </p>
                {controle(chaveMensal(mes, p.numero, p.email || p.oab || p.advogado), p.numero, t)}
              </div>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}

