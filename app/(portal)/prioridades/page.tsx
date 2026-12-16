import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import type { Metadata } from "next";
import Link from "next/link";
import "../mesa/mesa.css";
import { requireUser } from "@/lib/user";
import { getPrioridades, janela } from "@/lib/oab";
import { agoraBrasilia, lerDespacho, listarDespachos, pedidosAvulsos } from "@/lib/despachos";
import { DespachosAdvocacia, type DespachoView } from "@/components/DespachosAdvocacia";
import { monthName } from "@/lib/datas";
import { separarHipotese } from "@/lib/hipoteses";
import { TarefaControle } from "@/components/TarefaControle";
import { nomeCadastrado } from "@/lib/acessos";
import { auxiliaOJuiz, perfil } from "@/lib/papel";
import { chaveAvulsa, chaveDespacho, chaveMensal, getTarefas, nomesEquipe, SETORES, tarefaDe, type Tarefa, encerrada } from "@/lib/tarefas";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { PeAba } from "@/components/Paisagem";
import { CabPagina } from "@/components/CabPagina";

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
  const lido = await seguro(Promise.all([
    getPrioridades(mes),
    pedidosAvulsos(mes),
    getTarefas(),
    nomesEquipe(),
    nomeCadastrado(u.email),
    perfil(u),
  ]));
  // Sem as tarefas, todo pedido pareceria pendente: melhor avisar.
  if (!lido) return <main className="pagina"><CabPagina titulo="Pedidos da advocacia" sub="" /><Vazio tom="erro">Não foi possível ler os pedidos agora. Tente de novo em um minuto.</Vazio></main>;
  const [{ itens: todosItens, exemplo, meses }, todosAvulsos, tarefas, equipe, eu, pf] = lido;
  const meuNome = eu || u.name;
  // Despachos marcados pela advocacia e os dos últimos 7 dias: o juiz e quem trabalha na mesa dele convertem em prioridade.
  const [marcados, auxilia] = await Promise.all([mes === atual ? seguro(listarDespachos("", 7)) : null, auxiliaOJuiz(u)]);
  const so = (s: string) => s.replace(/\D/g, "");
  const dia = (n = 0) => agoraBrasilia(new Date(Date.now() + n * 86400000)).slice(0, 10);
  const despachos: DespachoView[] = (marcados || []).map((d) => {
    const quando = agoraBrasilia(new Date(d.inicio)), l = lerDespacho(d), passou = Date.parse(d.fim) < Date.now();
    const rot: DespachoView["dia"] = passou ? "realizado" : quando.startsWith(dia()) ? "hoje" : quando.startsWith(dia(1)) ? "amanhã" : "";
    const enc = tarefaDe(tarefas, chaveDespacho(d.id)), encerrado = encerrada(enc.situacao);
    return { ...l, id: d.id, comecou: Date.parse(d.inicio) <= Date.now(), encerrado: encerrado ? `Encerrado por ${enc.por} em ${enc.em.slice(0, 5)}` : "", processo: d.processo, dia: rot, quando: `${rot === "realizado" ? `realizado em ${quando.slice(0, 5)}` : rot || quando.slice(0, 5)} às ${quando.slice(11)}`, convertido: todosAvulsos.some((a) => a.despacho.slice(0, 16) === quando && so(a.processo) === so(d.processo)) };
  });
  const porVir = despachos.filter((d) => d.dia !== "realizado" && !d.encerrado), feitos = despachos.filter((d) => d.dia === "realizado" && !d.encerrado).reverse(), encerrados = despachos.filter((d) => d.encerrado).reverse();
  const nDia = (r: string) => porVir.filter((d) => d.dia === r).length;
  const mensais = todosItens.map((p) => {
    const t = tarefaDe(tarefas, chaveMensal(mes, p.numero, p.email || p.oab || p.advogado));
    // sem setor definido pela equipe, vale o que o advogado indicou
    return { p, t: !t.setor && p.responsavel ? { ...t, setor: p.responsavel } : t };
  });
  const avs = todosAvulsos.map((a) => ({ a, t: tarefaDe(tarefas, chaveAvulsa(a.recebido, a.processo)) }));
  const todas = [...mensais.map((x) => x.t), ...avs.map((x) => x.t)];
  const conta = (s: string) => todas.filter((t) => t.situacao === s).length;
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

  type Men = (typeof mensais)[number];
  type Avu = (typeof avs)[number];
  const noSetor = (t: Tarefa) => passa(t, "todas", setorSel);
  const men = mensais.filter((x) => noSetor(x.t)), avu = avs.filter((x) => noSetor(x.t));
  const cartoes = (m: Men[], v: Avu[] = []) => (
    <div className="ap-c"><ol className="prior-lista">
      {v.map(({ a, t }) => (
              <li key={chaveAvulsa(a.recebido, a.processo)} className={`prior avulso s-${t.situacao}`}>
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
      {m.map(({ p, t }) => (
            <li key={chaveMensal(mes, p.numero, p.email || p.oab || p.advogado)} className={`prior u${p.urgencia} s-${t.situacao}`}>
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
    </ol></div>
  );
  const ab = men.filter((x) => !encerrada(x.t.situacao)), abV = avu.filter((x) => !encerrada(x.t.situacao));
  const fimM = men.filter((x) => encerrada(x.t.situacao)), fimV = avu.filter((x) => encerrada(x.t.situacao));
  const onde = (l: { t: Tarefa }[]) => { const m = new Map<string, number>(); for (const x of l) m.set(x.t.setor || "Sem setor", (m.get(x.t.setor || "Sem setor") || 0) + 1); return [...m].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(" · "); };
  const semSetor = (l: { t: Tarefa }[]) => { const n = l.filter((x) => !x.t.setor).length; return n ? `${n} sem setor` : undefined; };
  const grupo = (id: string, titulo: string, l: Men[]): AbaPaisagem => ({ id, titulo, n: l.length, resumo: l.length ? onde(l) : "Nenhuma em aberto.", alerta: semSetor(l), conteudo: cartoes(l) });
  const concretas = abV.filter((x) => x.t.situacao === "urgencia").length;
  const abas: (AbaPaisagem & { faltou?: boolean })[] = [
    ...(mes === atual ? [{
      id: "despachos", titulo: "Despachos marcados", n: porVir.length, sempre: feitos.length + encerrados.length > 0, faltou: !marcados,
      resumo: porVir[0] ? `Próximo: ${porVir[0].quando}, ${porVir[0].nome}` : "Nenhum marcado.",
      alerta: [nDia("hoje") && `${nDia("hoje")} hoje`, nDia("amanhã") && `${nDia("amanhã")} amanhã`].filter(Boolean).join(" · ") || undefined,
      conteudo: <><DespachosAdvocacia itens={[...porVir, ...feitos]} encerrados={encerrados} equipe={equipe} podeConverter={pf.magistrado || auxilia} /><PeAba><Link href="/despachos/agendar">Agendar em nome de um advogado</Link></PeAba></>,
    }] : []),
    grupo("critica", "Crítica e muito alta", ab.filter((x) => x.p.urgencia >= 4)),
    grupo("alta", "Prioridade alta", ab.filter((x) => x.p.urgencia === 3)),
    grupo("demais", "Moderada e baixa", ab.filter((x) => x.p.urgencia < 3)),
    { id: "avulsos", titulo: "Pedidos avulsos", n: abV.length, resumo: abV.length ? onde(abV) : "Nenhum em aberto.", alerta: concretas ? `${concretas} com urgência concreta` : semSetor(abV), conteudo: cartoes([], abV) },
    { id: "finalizados", titulo: "Finalizados no mês", n: fimM.length + fimV.length, resumo: fimM.length + fimV.length ? onde([...fimM, ...fimV]) : "Nenhum ainda.", conteudo: cartoes(fimM, fimV) },
  ];

  return (
    <main className="pagina">
      <CabPagina titulo="Pedidos da advocacia" sub={<>Processos indicados em {nomeMes(mes)}: {todas.length} no mês, {conta("pendente")} pendente{conta("pendente") === 1 ? "" : "s"}. {mes === atual && (j.aberto ? `Envio aberto até ${j.fechaEm}.` : `Envio encerrado em ${j.fechaEm}.`)}</>}>
        <div className="cab-ac">
          <Link href={`/prioridades/historico?mes=${mes}`} className="btn btn-linha">Histórico por mês</Link>
          <Link href="/oab" className="btn btn-linha" target="_blank">Página dos advogados</Link>
        </div>
      </CabPagina>
      {exemplo && <p className="aviso-exemplo">Dados de exemplo: a planilha de respostas da OAB ainda não foi ligada ao portal.</p>}
      <div className="pag-abas">
        {meses.length > 1 && (
          <nav className="pv-chips" aria-label="Mês">
            {meses.slice(0, 6).map((m) => <Link key={m} className={`pv-chip ${m === mes ? "ativa" : ""}`} href={`/prioridades?mes=${m}`} aria-current={m === mes ? "true" : undefined}>{nomeMes(m)}</Link>)}
          </nav>
        )}
        <nav className="pv-chips" aria-label="Setor">
          <Link className={`pv-chip ${!setorSel ? "ativa" : ""}`} href={link({ setor: "" })} aria-current={!setorSel ? "true" : undefined}>Todos os setores</Link>
          {SETORES.map((st) => <Link key={st} className={`pv-chip ${st === setorSel ? "ativa" : ""}`} href={link({ setor: st })} aria-current={st === setorSel ? "true" : undefined}>{st}</Link>)}
          <Link className={`pv-chip ${setorSel === "sem" ? "ativa" : ""}`} href={link({ setor: "sem" })} aria-current={setorSel === "sem" ? "true" : undefined}>Sem setor</Link>
        </nav>
        <AbasPaisagem key={mes} abas={abas} rotulo="Pedidos da advocacia" inicial={filtro === "finalizadas" ? "finalizados" : ""} />
      </div>
    </main>
  );
}
