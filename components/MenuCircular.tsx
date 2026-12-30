"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ITENS, MAIS } from "./Nav";
import { sair } from "@/app/acoes";

/**
 * Menu circular do portal (13/12/2026, a partir do prompt "Circular Navigation"):
 * a barra de menu sai; o botão "Menu" (ou a tecla M) abre por cima da página um círculo de vidro com as
 * seções em volta do X. O primeiro anel tem as seções principais e "Mais"; os outros, o resto (com o que o
 * papel da pessoa permite) e "Voltar". Fecha pelo X, pelo Esc, por um clique fora e pela escolha de um item.
 * Com o menu aberto, o foco fica dentro dele e as setas passeiam pelos itens; ao fechar, o foco volta.
 * A busca do portal e o "Sair" ficam embaixo do círculo.
 */
export type ItemMenu = { href: string; nome: string; ic: string; desc: string };
type Item = ItemMenu;
type Papeis = {
  magistrado?: boolean; chefia?: boolean; admin?: boolean; produtividade?: boolean; raioX?: boolean; infancia?: boolean; plantao?: boolean; podeSair?: boolean;
  /** Outra área (a da advocacia): os itens do menu, sem a busca interna, e a ação de sair dela. */
  itens?: ItemMenu[]; aoSair?: () => Promise<void>;
};

const IC: Record<string, string> = {
  casa: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  mesa: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  balanca2: '<path d="M12 3v18M7 21h10M5 7h14"/>',
  pauta: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 15h3"/>',
  caneta: '<path d="M12 20h9"/><path d="M16.4 3.6a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/>',
  check: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m9 12 2 2 4-4"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  balanca: '<path d="M12 3v18M7 21h10M5 7h14"/><path d="m5 7-3 6a3 3 0 0 0 6 0Z"/><path d="m19 7-3 6a3 3 0 0 0 6 0Z"/>',
  grafico: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  grade: '<circle cx="5" cy="5" r="1.6"/><circle cx="12" cy="5" r="1.6"/><circle cx="19" cy="5" r="1.6"/><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/><circle cx="5" cy="19" r="1.6"/><circle cx="12" cy="19" r="1.6"/><circle cx="19" cy="19" r="1.6"/>',
  pulso: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  sobe: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  aviso: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  gente: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  livro: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  doc: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M16 13H8M16 17H8"/>',
  tela: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  telefone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
  ajuda: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  agenda: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/>',
  escudo: '<path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  toga: '<path d="m14 13-7.5 7.5a2.1 2.1 0 0 1-3-3L11 10"/><path d="m16 16 6-6M8 8l6-6M9 7l8 8M21 11l-8-8"/>',
  volta: '<path d="m12 19-7-7 7-7M19 12H5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  menu: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
  sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  lupa: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
};
const Svg = ({ n, size = 24 }: { n: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: IC[n] || "" }} />
);

const PRINCIPAL: Record<string, [string, string]> = {
  "/": ["casa", "Hoje, agenda, gabinete e notícias"],
  "/mesa": ["mesa", "Tudo o que pede você, numa tela só"],
  "/pauta": ["pauta", "Audiências das próximas duas semanas"],
  "/assinaturas": ["caneta", "Fila por prioridade"],
  "/providencias": ["check", "Pedidos entre os setores"],
  "/compromissos": ["relogio", "Agenda do juiz"],
  "/prioridades": ["balanca", "Pedidos da advocacia"],
  "/numeros": ["grafico", "Números do TJMG"],
};
const OUTROS: Record<string, [string, string]> = {
  "/pauta/preparo": ["agenda", "Lista de cada audiência"],
  "/despachos/agendar": ["telefone", "Para um advogado"],
  "/orientacoes": ["livro", "Como fazemos na unidade"],
  "/modelos": ["doc", "Termos, ofícios, mandados"],
  "/duvidas": ["ajuda", "Perguntas de todo dia"],
  "/sistemas": ["tela", "eproc, PJe, SEEU…"],
  "/equipe": ["gente", "Quem é quem na unidade"],
  "/contatos": ["lista", "Telefones e e-mails"],
  "/avisos": ["aviso", "Do gabinete e da equipe"],
  "/fotos": ["camera", "Fotos da comarca"],
};
const CURTO: Record<string, string> = {
  "/pauta/preparo": "Preparo",
  "/despachos/agendar": "Despacho",
  "/avisos": "Avisos",
  "/fotos": "Fotos",
};

const POR_ANEL = 9;

export function MenuCircular(papeis: Papeis) {
  const path = usePathname();
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [fase, setFase] = useState<"fechado" | "abre" | "aberto" | "fecha">("fechado");
  const [anel, setAnel] = useState(0);
  const [leg, setLeg] = useState<{ t: string; d: string } | null>(null);
  const [novo, setNovo] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const xRef = useRef<HTMLButtonElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const volta = useRef<HTMLElement | null>(null);

  const ativo = (h: string) => (h === "/" || h === "/oab" ? path === h : path === h || path.startsWith(h + "/"));

  const aneis = useMemo(() => {
    if (papeis.itens) return [papeis.itens];
    const principal: Item[] = ITENS.map((i) => ({ href: i.href, nome: i.nome, ic: PRINCIPAL[i.href]?.[0] || "grade", desc: PRINCIPAL[i.href]?.[1] || "" }));
    const papel: Item[] = [
      ...(papeis.plantao ? [{ href: "/plantao", nome: "Plantão", ic: "aviso", desc: "Expedientes do plantão regional" }] : []),
      ...(papeis.infancia ? [{ href: "/infancia", nome: "Infância", ic: "gente", desc: "O que a Rede avisou que está nos autos" }] : []),
      ...(papeis.raioX ? [{ href: "/raio-x", nome: "Raio-X", ic: "pulso", desc: "Em que focar na comarca" }] : []),
      ...(papeis.produtividade ? [{ href: "/produtividade", nome: "Produtividade", ic: "sobe", desc: "Minutas e produtividade" }] : []),
      ...(papeis.chefia ? [{ href: "/chefia", nome: "Chefia", ic: "escudo", desc: "Conferência antes da assinatura" }] : []),
      ...(papeis.magistrado ? [{ href: "/magistrado", nome: "Magistrado", ic: "toga", desc: "Área do magistrado" }] : []),
      ...(papeis.admin ? [{ href: "/pessoas", nome: "Pessoas", ic: "pessoa", desc: "Fichas da equipe" }] : []),
    ];
    const outros: Item[] = MAIS.map((i) => ({ href: i.href, nome: CURTO[i.href] || i.nome, ic: OUTROS[i.href]?.[0] || "grade", desc: OUTROS[i.href]?.[1] || i.nome }));
    const resto = [...papel, ...outros];
    // anéis seguintes: até 7 itens + "Mais" (se houver outro anel) + "Voltar"
    const pedacos: Item[][] = [];
    for (let k = 0; k < resto.length; k += POR_ANEL - 2) pedacos.push(resto.slice(k, k + POR_ANEL - 2));
    const MAIS_IT: Item = { href: "@mais", nome: "Mais", ic: "grade", desc: "As outras páginas do portal" };
    const VOLTA_IT: Item = { href: "@volta", nome: "Voltar", ic: "volta", desc: "Ao menu principal" };
    return [
      [...principal, ...(pedacos.length ? [MAIS_IT] : [])],
      ...pedacos.map((p, k) => [...p, ...(k < pedacos.length - 1 ? [MAIS_IT] : []), VOLTA_IT]),
    ];
  }, [papeis.itens, papeis.raioX, papeis.plantao, papeis.infancia, papeis.produtividade, papeis.chefia, papeis.magistrado, papeis.admin]);

  const abrir = useCallback(() => {
    volta.current = document.activeElement as HTMLElement | null;
    setAnel(0);
    setLeg(null);
    setAberto(true);
    setFase("abre");
    setNovo(false);
    try { localStorage.setItem("menu-circular-visto", "1"); } catch {}
  }, []);
  const fechar = useCallback((foco = true) => {
    setAberto(false);
    setFase("fecha");
    if (foco) volta.current?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => { try { setNovo(!localStorage.getItem("menu-circular-visto")); } catch {} }, []);

  // fase da animação; trava a rolagem da página enquanto aberto
  useEffect(() => {
    if (fase === "abre") {
      document.body.style.overflow = "hidden";
      requestAnimationFrame(() => xRef.current?.focus({ preventScroll: true }));
      const t = window.setTimeout(() => setFase("aberto"), 480);
      return () => window.clearTimeout(t);
    }
    if (fase === "fecha") {
      document.body.style.overflow = "";
      const t = window.setTimeout(() => setFase("fechado"), 380);
      return () => window.clearTimeout(t);
    }
  }, [fase]);

  // tecla M abre de qualquer página (fora de campos de texto)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      // No computador a tecla M recolhe ou devolve o menu lateral (components/Lateral.tsx); aqui ela só vale em tela estreita.
      if (aberto || e.metaKey || e.ctrlKey || e.altKey || window.innerWidth >= 1101) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("input, textarea, select, [contenteditable]")) return;
      if (e.key === "m" || e.key === "M") { e.preventDefault(); abrir(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [aberto, abrir]);

  // fechou a página por outro caminho (voltar do navegador): fecha o menu
  useEffect(() => { if (aberto) fechar(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [path]);

  const trocaAnel = (a: number) => {
    setAnel(a);
    setLeg(null);
    requestAnimationFrame(() => caixa.current?.querySelector<HTMLElement>(".cn-a")?.focus({ preventScroll: true }));
  };

  const teclas = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); if (anel) trocaAnel(0); else fechar(); return; }
    const raiz = caixa.current;
    if (!raiz) return;
    const itens = Array.from(raiz.querySelectorAll<HTMLElement>(".cn-a"));
    const i = itens.indexOf(document.activeElement as HTMLElement);
    if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
      itens[i < 0 ? (d > 0 ? 0 : itens.length - 1) : (i + d + itens.length) % itens.length]?.focus();
      return;
    }
    if (e.key === "Tab") {
      const foc = Array.from(raiz.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input"));
      const k = foc.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && k <= 0) { e.preventDefault(); foc[foc.length - 1]?.focus(); }
      else if (!e.shiftKey && k === foc.length - 1) { e.preventDefault(); foc[0]?.focus(); }
    }
  };

  const itens = aneis[Math.min(anel, aneis.length - 1)];
  const pos = (i: number, n: number) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    const r = (160 / 460) * 100;
    return { left: `${(50 + r * Math.cos(a)).toFixed(2)}%`, top: `${(50 + r * Math.sin(a)).toFixed(2)}%`, ["--dx" as string]: `${(-r * Math.cos(a)).toFixed(1)}%`, ["--dy" as string]: `${(-r * Math.sin(a)).toFixed(1)}%` };
  };

  return (
    <>
      <button ref={botao} type="button" className={`menu-bt${novo ? " pulsa" : ""}`} aria-haspopup="dialog" aria-expanded={aberto} onClick={abrir}>
        <Svg n="menu" size={18} />
        <span>Menu</span>
        <kbd aria-hidden="true">M</kbd>
      </button>
      {fase !== "fechado" && (
        <div
          ref={caixa}
          className={`cn${fase === "abre" ? " abre" : fase === "fecha" ? " fecha" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label="Menu do portal"
          tabIndex={-1}
          onKeyDown={teclas}
          onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}
          onPointerOver={(e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-t]"); if (b) setLeg({ t: b.dataset.t || "", d: b.dataset.d || "" }); }}
          onFocus={(e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-t]"); if (b) setLeg({ t: b.dataset.t || "", d: b.dataset.d || "" }); }}
        >
          <div className="cn-c">
            <span className="cn-anel" style={{ rotate: `${anel * 40}deg` }} />
            <button ref={xRef} type="button" className={`cn-x${anel ? " volta" : ""}`} aria-label={anel ? "Voltar ao menu principal" : "Fechar o menu"} onClick={() => (anel ? trocaAnel(0) : fechar())}>
              <Svg n={anel ? "volta" : "x"} />
            </button>
            <ul className="cn-l" key={anel}>
              {itens.map((it, i) => (
                <li key={it.href + it.nome} className="cn-i" style={{ ...pos(i, itens.length), ["--k" as string]: i }}>
                  {it.href.startsWith("@") ? (
                    <button type="button" className="cn-a" data-t={it.nome} data-d={it.desc} onClick={() => trocaAnel(it.href === "@mais" ? anel + 1 : 0)}>
                      <Svg n={it.ic} />
                      <span>{it.nome}</span>
                    </button>
                  ) : (
                    <Link
                      href={it.href}
                      className="cn-a"
                      data-t={it.nome}
                      data-d={it.desc}
                      aria-current={ativo(it.href) ? "page" : undefined}
                      onClick={(e) => { e.preventDefault(); fechar(false); router.push(it.href); }}
                    >
                      <Svg n={it.ic} />
                      <span>{it.nome}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <div className="cn-leg" aria-live="polite">
            <b>{leg?.t || (anel ? "Mais" : "Menu")}</b>
            <span>{leg?.d || "Escolha para onde ir."}</span>
          </div>
          {!papeis.itens && <BuscaViva aoIr={(href, externo) => { fechar(false); if (externo) window.open(href, "_blank", "noopener"); else router.push(href); }} />}
          <p className="cn-dica">Setas giram · Enter abre · <kbd>Esc</kbd> fecha · <kbd>M</kbd> abre de qualquer página</p>
          {papeis.podeSair && (
            <button type="button" className="cn-sair" onClick={() => { fechar(false); void (papeis.aoSair || sair)(); }}>
              <Svg n="sair" size={16} />
              Sair do portal
            </button>
          )}
        </div>
      )}
    </>
  );
}

type Res = { titulo: string; trecho: string; href: string; onde: string; externo?: boolean };

/** Busca ao vivo, embaixo do círculo: a cada letra (com uma pausa curta) mostra até 8 resultados;
 *  setas escolhem, Enter abre; Enter sem escolha leva à página de busca com todos os resultados. */
function BuscaViva({ aoIr }: { aoIr: (href: string, externo?: boolean) => void }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Res[]>([]);
  const [sel, setSel] = useState(-1);
  const [carregando, setCarregando] = useState(false);
  const [feito, setFeito] = useState("");
  const pedido = useRef(0);

  useEffect(() => {
    const termo = q.trim();
    if (termo.length < 2) { setRes([]); setSel(-1); setFeito(""); return; }
    const n = ++pedido.current;
    setCarregando(true);
    const t = window.setTimeout(async () => {
      try {
        const r = await fetch(`/api/busca?q=${encodeURIComponent(termo)}`, { headers: { accept: "application/json" } });
        const j = r.ok && r.headers.get("content-type")?.includes("json") ? ((await r.json()) as { res: Res[] }) : { res: [] };
        if (n !== pedido.current) return;
        setRes(j.res || []);
        setSel(-1);
        setFeito(termo);
      } catch {
        if (n === pedido.current) setRes([]);
      } finally {
        if (n === pedido.current) setCarregando(false);
      }
    }, 180);
    return () => window.clearTimeout(t);
  }, [q]);

  const vaiPara = (r: Res) => aoIr(r.href, r.externo);
  const todos = () => aoIr(`/busca?q=${encodeURIComponent(q.trim())}`);

  return (
    <div className="cn-busca-w">
      <form
        role="search"
        className="cn-busca"
        onSubmit={(e) => { e.preventDefault(); if (sel >= 0 && res[sel]) vaiPara(res[sel]); else if (q.trim()) todos(); }}
      >
        <Svg n="lupa" size={16} />
        <input
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Buscar no portal"
          placeholder="Buscar processo, aviso, pessoa ou página"
          autoComplete="off"
          role="combobox"
          aria-expanded={res.length > 0}
          aria-controls="cn-res"
          aria-activedescendant={sel >= 0 ? `cn-r-${sel}` : undefined}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.stopPropagation();
              e.preventDefault();
              if (!res.length) return;
              const d = e.key === "ArrowDown" ? 1 : -1;
              setSel((s) => (s < 0 ? (d > 0 ? 0 : res.length - 1) : (s + d + res.length) % res.length));
            } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.stopPropagation();
            } else if (e.key === "Escape" && q) {
              e.stopPropagation();
              e.preventDefault();
              setQ("");
            }
          }}
        />
        {carregando && <span className="cn-busca-gira" aria-hidden="true" />}
      </form>
      {q.trim().length >= 2 && !carregando && feito && (
        <ul className="cn-res" id="cn-res" role="listbox" aria-label="Resultados da busca">
          {res.length === 0 && <li className="cn-res-vazio">Nada encontrado para “{feito}”.</li>}
          {res.map((r, i) => (
            <li key={r.href + r.titulo + i} id={`cn-r-${i}`} role="option" aria-selected={i === sel}>
              <button type="button" className={i === sel ? "sel" : ""} onMouseEnter={() => setSel(i)} onClick={() => vaiPara(r)}>
                <small>{r.onde}</small>
                <b>{r.titulo}</b>
                {r.trecho && <span>{r.trecho}</span>}
              </button>
            </li>
          ))}
          {res.length > 0 && (
            <li className="cn-res-todos">
              <button type="button" onClick={todos}>Ver todos os resultados para “{feito}” →</button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
