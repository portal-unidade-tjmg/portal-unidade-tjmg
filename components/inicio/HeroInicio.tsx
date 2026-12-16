"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconeAviso, IconeCalendario, IconeCamera, IconeCaneta, IconeCheck, IconeLupa, IconeRelogio } from "@/components/icones";

/**
 * Topo do Início (desenho Taveira & Sodré, aprovado em 13/12/2026): tela cheia escura,
 * saudação em três linhas, ações rápidas, e as quatro escolhas (Hoje, Agenda, Gabinete,
 * Notícias) em pílulas. A frase e o cartão de vidro passam sozinhos a cada 5,6 s;
 * o clique numa pílula desce direto à seção.
 */
export type Parte = { id: string; nome: string; frase: string; num: string; texto: string };
/** Resumo do Raio-X para a janela "Críticos agora" (só para quem vê o Raio-X). */
/** Botão da barra de ações do topo (o Painel do Advogado usa os seus). */
export type AcaoTopo = { href: string; rot: string; ic: React.ReactNode; urg?: boolean };
export type Criticos = { criticas: number; serias: number; corte: string };

const ACOES = [
  { href: "/avisos", rot: "Aviso", ic: <IconeAviso size={19} /> },
  { href: "/assinaturas/pedir", rot: "Pedir assinatura", ic: <IconeCaneta size={19} />, urg: true },
  { href: "/providencias", rot: "Providência", ic: <IconeCheck size={19} /> },
  { href: "/compromissos", rot: "Compromisso", ic: <IconeCalendario size={19} /> },
  { href: "/despachos/agendar", rot: "Despacho", ic: <IconeRelogio size={19} /> },
  { href: "/fotos", rot: "Foto da comarca", ic: <IconeCamera size={19} /> },
];

const PASSO = 5600;

/** Rola até a seção pela soma das alturas (as seções são "sticky": offsetTop não serve). */
export function irParaSecao(id: string) {
  const cam = document.querySelector<HTMLElement>(".camadas");
  const alvo = document.getElementById(id);
  if (!cam || !alvo) return;
  let y = cam.getBoundingClientRect().top + window.scrollY;
  for (const el of Array.from(cam.children) as HTMLElement[]) {
    if (el === alvo) break;
    y += el.offsetHeight;
  }
  const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: Math.max(0, y - 8), behavior: reduz ? "auto" : "smooth" });
}

export function HeroInicio({ saudacao, nome, linha3, data, partes, crit, maxima, rotulo, acoes = ACOES, busca = true }: { saudacao: string; nome: string; linha3: string; data: string; partes: Parte[]; crit?: Criticos; maxima?: React.ReactNode; rotulo?: string; acoes?: AcaoTopo[]; busca?: boolean }) {
  const [i, setI] = useState(0);
  const [saindo, setSaindo] = useState(false);
  const [mostra, setMostra] = useState(0);
  const raiz = useRef<HTMLElement>(null);
  const visivel = useRef(true);
  const relogio = useRef<number | undefined>(undefined);

  const trocar = (n: number) => {
    const alvo = ((n % partes.length) + partes.length) % partes.length;
    setI(alvo);
    setSaindo(true);
    window.setTimeout(() => { setMostra(alvo); setSaindo(false); }, 380);
  };

  const ligar = () => {
    window.clearInterval(relogio.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    relogio.current = window.setInterval(() => {
      if (visivel.current && !document.hidden) setI((v) => { const n = (v + 1) % partes.length; setSaindo(true); window.setTimeout(() => { setMostra(n); setSaindo(false); }, 380); return n; });
    }, PASSO);
  };

  useEffect(() => {
    ligar();
    const el = raiz.current;
    let io: IntersectionObserver | undefined;
    if (el && "IntersectionObserver" in window) {
      io = new IntersectionObserver(([e]) => { visivel.current = e.isIntersecting && e.intersectionRatio > 0.3; }, { threshold: [0, 0.3, 0.6] });
      io.observe(el);
    }
    return () => { window.clearInterval(relogio.current); io?.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const p = partes[mostra];
  return (
    <section className="cam rh-hero" aria-labelledby="h-ini" ref={raiz}>
      <div className="rh-hero-fundo" aria-hidden="true" />
      <div className="rh-wrap rh-hero-grade">
        <div className="rh-hero-esq">
          <span className="rh-rot">{rotulo || "Portal dos Servidores"} · {data}</span>
          <h1 id="h-ini" className="rh-hero-tt">
            <span><span>{saudacao},</span></span>
            <span><span>{nome}.</span></span>
            <span className="apag"><span>{linha3}</span></span>
          </h1>
          <nav className="rh-dock" aria-label="Ações rápidas">
            {acoes.map((a, k) => (
              <Link key={a.href} href={a.href} className={`rh-dk${a.urg ? " urg" : ""}`} style={{ ["--k" as string]: k }} aria-label={a.rot}>
                {a.ic}
                <span className="rh-dk-tip">{a.rot}</span>
              </Link>
            ))}
            {busca && <>
            <span className="rh-dk-sep" aria-hidden="true" />
            <Link href="/busca" className="rh-dk" style={{ ["--k" as string]: 6 }} aria-label="Buscar">
              <IconeLupa size={19} />
              <span className="rh-dk-tip">Buscar</span>
            </Link>
            </>}
          </nav>
        </div>

        <div className="rh-hero-dir">
          <p className="rh-frase" aria-live="polite"><span className={saindo ? "sai" : "vem"} key={mostra}>{p.frase}</span></p>
          <div className="rh-passos">
            <button type="button" className="rh-pb" aria-label="Anterior" onClick={() => { trocar(i - 1); ligar(); }}>‹</button>
            <span className="tn">{String(i + 1).padStart(2, "0")}</span>
            <span className="rh-trilho" aria-hidden="true"><i style={{ width: `${((i + 1) / partes.length) * 100}%` }} /></span>
            <span className="tn">{String(partes.length).padStart(2, "0")}</span>
            <button type="button" className="rh-pb" aria-label="Próximo" onClick={() => { trocar(i + 1); ligar(); }}>›</button>
          </div>
        </div>

        <div className="rh-hero-pe">
          <div className="rh-pilulas" role="group" aria-label="Escolha o que ver">
            {partes.map((x, k) => (
              <button
                key={x.id}
                type="button"
                className="rh-pil"
                style={{ ["--k" as string]: k }}
                aria-current={k === i}
                onClick={() => { trocar(k); ligar(); irParaSecao(x.id); }}
                onKeyDown={(e) => {
                  const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                  if (!d) return;
                  e.preventDefault();
                  const n = (k + d + partes.length) % partes.length;
                  trocar(n); ligar();
                  (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
                }}
              >
                {x.nome}
              </button>
            ))}
          </div>
          <div className={`rh-cards${maxima ? " tres" : ""}`}>
          {maxima}
          {crit && crit.criticas + crit.serias > 0 && (
            <Link href="/raio-x" className={`rh-card rh-crit ${crit.criticas ? "critico" : "serio"}`} aria-label={`Críticos agora: ${crit.criticas} críticas e ${crit.serias} sérias no Raio-X de ${crit.corte}. Ver no Raio-X`}>
              <small><i className="rh-crit-p" aria-hidden="true" />Críticos agora</small>
              <b className="tn">{crit.criticas || crit.serias}</b>
              <span>{crit.criticas ? (crit.criticas === 1 ? "crítica" : "críticas") : (crit.serias === 1 ? "séria" : "sérias")}{crit.criticas > 0 && crit.serias > 0 ? ` · ${crit.serias} ${crit.serias === 1 ? "séria" : "sérias"}` : ""}</span>
              <span className="rh-crit-ref">Raio-X de {crit.corte}</span>
              <em>Ver no Raio-X →</em>
            </Link>
          )}
          <button type="button" className={`rh-card${saindo ? " troca" : ""}`} onClick={() => irParaSecao(p.id)} aria-label={`${p.nome}: ${p.num} ${p.texto}. Abrir`}>
            <small>{p.nome}</small>
            <b className="tn">{p.num}</b>
            <span>{p.texto}</span>
            <span className="rh-card-l" aria-hidden="true"><i key={i} /></span>
            <em>Abrir ↓</em>
          </button>
          </div>
        </div>
      </div>
    </section>
  );
}
