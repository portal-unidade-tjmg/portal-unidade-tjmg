"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { descobrirFolha } from "@/lib/folha";
import { EVENTOS, eventosDoDia, ROTULO_TIPO, type Evento, type TipoDia } from "@/lib/calendario";

/**
 * Folha "Agenda" do Início (16/12/2026): o calendário conversa com a lista ao lado. Sem dia escolhido, a lista traz
 * o que vem pela frente; tocar num dia mostra só ele; os filtros valem para os dois lados.
 */
export type CompAg = { id: string; data: string; inicio: string; fim: string; tipo: string; titulo: string; local: string; providencia: string };
export type FeriasAg = { nome: string; inicio: string; fim: string; substituto: string };
export type AnivAg = { nome: string; dia: number; mes: number };
export type PlantaoAg = { dia: string; quem: { nome: string; tel: string }[] };

type Grupo = "juiz" | "feriado" | "plantao" | "ferias" | "aniv";
type Item = { id: string; g: Grupo; ini: string; fim: string; hora?: string; tit: string; det?: React.ReactNode; atraso?: boolean; varios?: boolean };

const GRUPOS: [Grupo, string][] = [["juiz", "Juiz"], ["feriado", "Feriados"], ["plantao", "Plantão"], ["ferias", "Férias"], ["aniv", "Aniversários"]];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const TIPOS: TipoDia[] = ["feriado", "municipal", "suspensao", "recesso"];
const PRIMEIROS = 6;
// valores fixos: uma lista nova a cada desenho refaria os cálculos
const NENHUM: PlantaoAg[] = [];
const SEM_EXTRAS: Evento[] = []; // plantões e feriados do município, da aba Unidade

const p2 = (n: number) => String(n).padStart(2, "0");
const ymd = (a: number, m: number, d: number) => `${a}-${p2(m + 1)}-${p2(d)}`;
const ddmm = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const utc = (s: string) => new Date(s + "T12:00:00Z");
const mais = (s: string, n: number) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const entre = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 864e5);

export function AgendaInicio({ hoje, comps, ferias, aniversarios, plantao = NENHUM, extras = SEM_EXTRAS, semComps = false, semFerias = false }: {
  hoje: string; comps: CompAg[]; ferias: FeriasAg[]; aniversarios: AnivAg[]; plantao?: PlantaoAg[]; extras?: Evento[]; semComps?: boolean; semFerias?: boolean;
}) {
  const [sel, setSel] = useState("");
  const [filtro, setFiltro] = useState<Grupo | "">("");
  const [tudo, setTudo] = useState(false);
  const [ref, setRef] = useState(() => ({ a: Number(hoje.slice(0, 4)), m: Number(hoje.slice(5, 7)) - 1 }));

  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => { descobrirFolha(raiz.current); }, [sel, filtro, tudo]);

  const itens = useMemo<Item[]>(() => {
    const l: Item[] = [];
    for (const c of comps) l.push({ id: "c" + c.id, g: "juiz", ini: c.data, fim: c.data, hora: c.inicio, tit: c.titulo, atraso: c.data < hoje, det: [c.tipo, c.inicio && `${c.inicio}${c.fim ? ` às ${c.fim}` : ""}`, c.local, c.providencia].filter(Boolean).join(" · ") });
    for (const e of [...EVENTOS, ...extras]) l.push({ id: "e" + e.inicio + e.nome, g: e.tipo === "plantao" ? "plantao" : "feriado", ini: e.inicio, fim: e.fim || e.inicio, tit: e.nome, det: e.tipo === "recesso" || e.tipo === "plantao" ? undefined : ROTULO_TIPO[e.tipo] });
    for (const p of plantao) l.push({
      id: "p" + p.dia, g: "plantao", ini: p.dia, fim: p.dia, tit: p.quem.map((q) => q.nome).join(" e "),
      det: <>Oficiais de plantão{p.quem.filter((q) => q.tel).map((q) => <span key={q.nome}> · {p.quem.length > 1 ? `${q.nome} ` : ""}<a className="tn" href={`tel:+55${q.tel.replace(/\D/g, "")}`}>{q.tel}</a></span>)}</>,
    });
    for (const f of ferias) l.push({ id: "f" + f.nome + f.inicio, g: "ferias", ini: f.inicio, fim: f.fim, tit: `Férias de ${f.nome}`, det: f.substituto ? `Responde: ${f.substituto.split(";").map((x) => x.trim()).filter(Boolean).join(", ")}` : undefined });
    // o aniversário volta todo ano: o passado, este e os dois seguintes cobrem a navegação do calendário
    const ano = Number(hoje.slice(0, 4));
    for (const a of aniversarios) for (let y = ano - 1; y <= ano + 2; y++) { const d = ymd(y, a.mes - 1, a.dia); l.push({ id: `a${a.nome}${d}`, g: "aniv", ini: d, fim: d, tit: `Aniversário de ${a.nome}` }); }
    return l.sort((x, y) => x.ini.localeCompare(y.ini) || (x.hora || "99").localeCompare(y.hora || "99"));
  }, [comps, ferias, aniversarios, plantao, extras, hoje]);

  const vale = (i: Item) => !filtro || i.g === filtro;
  const doDia = (d: string) => itens.filter((i) => d >= i.ini && d <= i.fim);

  // Adiante: 60 dias em "Tudo"; um ano quando há filtro. Em "Tudo", a escala dos oficiais vira uma linha só.
  const adiante = useMemo(() => {
    const lim = mais(hoje, filtro ? 365 : 60);
    const l = itens.filter((i) => (i.fim >= hoje || i.atraso) && i.ini <= lim && (!filtro || i.g === filtro));
    if (filtro) return l;
    const esc = l.filter((i) => i.id.startsWith("p"));
    if (esc.length < 3) return l;
    const r: Item = { id: "escala", g: "plantao", ini: esc[0].ini, fim: esc[esc.length - 1].ini, tit: "Plantão dos oficiais de justiça", det: "Ver a escala dia a dia", varios: true };
    return l.filter((i) => !i.id.startsWith("p")).concat(r).sort((x, y) => x.ini.localeCompare(y.ini));
  }, [itens, filtro, hoje]);

  const lista = sel ? doDia(sel).filter(vale) : tudo ? adiante : adiante.slice(0, PRIMEIROS);
  const resto = sel || tudo ? 0 : adiante.length - lista.length;
  const ir = (d: number) => setRef(({ a, m }) => ({ a: a + Math.floor((m + d) / 12), m: (((m + d) % 12) + 12) % 12 }));
  const filtrar = (g: Grupo | "") => { setFiltro(g); setTudo(false); setSel(""); };
  const abrirDia = (d: string) => { setSel((s) => (s === d ? "" : d)); setRef({ a: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) - 1 }); };
  const tocarItem = (i: Item) => { if (i.varios) return filtrar("plantao"); abrirDia(i.ini < hoje && i.fim >= hoje ? hoje : i.ini); };

  const quando = (i: Item) => {
    if (i.atraso) return "atrasado";
    if (i.ini <= hoje) return i.fim > i.ini ? `até ${ddmm(i.fim)}` : "hoje";
    const n = entre(hoje, i.ini);
    return n === 1 ? "amanhã" : `em ${n} dias`;
  };

  const vagos = new Date(Date.UTC(ref.a, ref.m, 1)).getUTCDay();
  const dias = new Date(Date.UTC(ref.a, ref.m + 1, 0)).getUTCDate();
  const noMesDeHoje = ref.a === Number(hoje.slice(0, 4)) && ref.m === Number(hoje.slice(5, 7)) - 1;
  const dSel = sel ? utc(sel) : null;
  const falta = (filtro === "juiz" && semComps) || (filtro === "ferias" && semFerias);

  return (
    <div className="agi" ref={raiz}>
      <div className="agi-cal">
        <div className="agi-mes">
          <h3 aria-live="polite">{MESES[ref.m]} <span>{ref.a}</span></h3>
          {!noMesDeHoje && <button type="button" className="agi-hoje" onClick={() => { setSel(""); setRef({ a: Number(hoje.slice(0, 4)), m: Number(hoje.slice(5, 7)) - 1 }); }}>Hoje</button>}
          <button type="button" className="agi-nav" onClick={() => ir(-1)} aria-label="Mês anterior"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 5l-5 5 5 5" /></svg></button>
          <button type="button" className="agi-nav" onClick={() => ir(1)} aria-label="Próximo mês"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 5l5 5-5 5" /></svg></button>
        </div>
        <div className="agi-grade">
          {SEMANA.map((s) => <span key={s} className="agi-sem" aria-hidden="true">{s.slice(0, 3)}</span>)}
          {Array.from({ length: dias }, (_, i) => {
            const d = ymd(ref.a, ref.m, i + 1);
            const l = doDia(d);
            const bons = l.filter(vale);
            const tipo = !filtro || filtro === "feriado" ? TIPOS.find((t) => [...eventosDoDia(d), ...extras.filter((e) => d >= e.inicio && d <= (e.fim || e.inicio))].some((e) => e.tipo === t)) : undefined;
            const pontos = GRUPOS.filter(([g]) => g !== "feriado" && bons.some((x) => x.g === g));
            const sem = utc(d).getUTCDay();
            return (
              <button type="button" key={d} style={i ? undefined : { gridColumnStart: vagos + 1 }} aria-pressed={d === sel} aria-current={d === hoje ? "date" : undefined}
                className={["agi-d", tipo ? `t-${tipo}` : "", sem % 6 ? "" : "fds", filtro && !bons.length ? "fora" : ""].filter(Boolean).join(" ")}
                aria-label={`${i + 1} de ${MESES[ref.m]}${bons.length ? ": " + bons.map((x) => x.tit).join("; ") : ""}`} title={bons.map((x) => x.tit).join(" · ") || undefined}
                onClick={() => abrirDia(d)}>
                {i + 1}
                <span className="agi-pts" aria-hidden="true">{pontos.map(([g]) => <i key={g} className={`g-${g}`} />)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="agi-lado">
        <div className="agi-fil" role="group" aria-label="O que mostrar">
          <button type="button" aria-pressed={!filtro} onClick={() => filtrar("")}>Tudo</button>
          {GRUPOS.map(([g, nome]) => <button type="button" key={g} aria-pressed={filtro === g} onClick={() => filtrar(filtro === g ? "" : g)}><i className={`g-${g}`} aria-hidden="true" />{nome}</button>)}
        </div>
        <div className="agi-cab">
          <h3 aria-live="polite">{dSel ? `${SEMANA[dSel.getUTCDay()]}, ${dSel.getUTCDate()} de ${MESES[dSel.getUTCMonth()]}` : "Próximos dias"}</h3>
          {sel && <button type="button" onClick={() => setSel("")}>Voltar aos próximos dias</button>}
        </div>
        {lista.length === 0 && <p className="agi-nada">{falta ? "Não foi possível ler agora. Tente de novo em um minuto." : sel ? "Nada marcado neste dia." : "Nada à frente por aqui."}</p>}
        <ol className="agi-l" key={sel + filtro}>
          {lista.map((i) => (
            <li key={i.id}>
              <button type="button" className="agi-q tn" onClick={() => tocarItem(i)} aria-label={i.varios ? "Ver a escala dia a dia" : `Ver ${ddmm(i.ini)} no calendário`}>
                <b>{i.ini.slice(8, 10)}</b><span>{MESES[Number(i.ini.slice(5, 7)) - 1].slice(0, 3)}</span>
              </button>
              <div className="agi-t"><b>{i.tit}</b>{i.varios ? <button type="button" onClick={() => tocarItem(i)}>{i.det}</button> : i.det ? <small>{i.det}</small> : null}</div>
              <span className={`agi-em${i.atraso || i.ini === hoje || quando(i) === "amanhã" ? " ja" : ""}`}>{sel ? (i.fim > i.ini ? `${ddmm(i.ini)} a ${ddmm(i.fim)}` : i.hora || "") : <>{i.hora && <b className="tn">{i.hora}</b>}{i.fim > i.ini && i.ini > hoje ? `até ${ddmm(i.fim)}` : quando(i)}</>}</span>
            </li>
          ))}
        </ol>
        <p className="agi-pe">
          {resto > 0 && <button type="button" onClick={() => setTudo(true)}>Mostrar mais {resto}</button>}
          {tudo && !sel && <button type="button" onClick={() => setTudo(false)}>Mostrar menos</button>}
          <Link href="/compromissos">Compromissos do juiz</Link>
        </p>
      </div>
    </div>
  );
}
