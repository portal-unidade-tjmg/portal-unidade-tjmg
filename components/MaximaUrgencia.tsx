"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { interagirProvidencia, mudarProvidencia } from "@/app/(portal)/providencias/acao";
import { AlertaMaxima } from "./AlertaMaxima";
import { recado } from "./Recado";
import { nomeCurto } from "@/lib/texto";
import { abrirAba } from "@/lib/abrirAba";
import type { ProvView } from "./Providencias";

type Item = ProvView & { resposta: "" | "sim" | "nao"; apoio: boolean; fila: boolean; fecha: boolean };

// Janelas fechadas pelo setor, pelo juiz ou pela assessoria: lembradas neste navegador, por tarefa e horário.
const GUARDA = "maximas-fechadas";
const lerFechadas = (): string[] => { try { return JSON.parse(localStorage.getItem(GUARDA) || "[]"); } catch { return []; } };

/**
 * Máxima urgência em todas as páginas (16/12/2026): pergunta ao portal ao abrir, ao trocar de página, ao voltar para a aba e a
 * cada minuto — também com a aba escondida, para o título do navegador chamar a atenção.
 */
export function MaximaUrgencia() {
  const path = usePathname();
  const router = useRouter();
  const [itens, setItens] = useState<Item[]>([]);
  const [fechadas, setFechadas] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const ultima = useRef(0);
  const dadas = useRef(new Map<string, { resposta: "sim" | "nao"; em: number }>()); // respostas recém-salvas: valem por 1 min, até a planilha devolvê-las

  const ler = useCallback(async (forcar = false) => {
    if (!forcar && Date.now() - ultima.current < 10_000) return;
    ultima.current = Date.now();
    try {
      const r = await fetch("/api/maxima", { cache: "no-store" });
      if (!r.ok || !r.headers.get("content-type")?.includes("json")) return;
      const d = (await r.json()) as { itens?: Item[] };
      if (d.itens) setFechadas((f) => [...new Set([...f, ...lerFechadas()])]);
      if (d.itens) window.dispatchEvent(new CustomEvent("maximas", { detail: d.itens })); // a janela do Início acompanha
      if (d.itens) setItens(d.itens.map((i) => {
        const dada = dadas.current.get(i.id + i.limite);
        return !i.resposta && dada && Date.now() - dada.em < 60_000 ? { ...i, resposta: dada.resposta } : i;
      }));
    } catch { /* sem conexão: fica o que já está na tela */ }
  }, []);

  useEffect(() => { const t = setTimeout(() => ler(), 0); return () => clearTimeout(t); }, [path, ler]);
  useEffect(() => {
    const t = setInterval(() => ler(true), 60_000);
    const volta = () => { if (document.visibilityState === "visible") ler(); };
    document.addEventListener("visibilitychange", volta);
    window.addEventListener("focus", volta);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", volta); window.removeEventListener("focus", volta); };
  }, [ler]);

  const pedir = itens.find((i) => !i.resposta && !(i.fecha && fechadas.includes(i.id + i.limite)));
  const fazendo = itens.filter((i) => i.resposta === "sim" && !i.apoio && !i.fecha);
  const fechar = (p: Item) => {
    const l = [...new Set([...lerFechadas(), ...fechadas, p.id + p.limite])].slice(-40);
    setFechadas(l);
    try { localStorage.setItem(GUARDA, JSON.stringify(l)); } catch { /* sem armazenamento: vale até recarregar */ }
  };

  // Com a aba escondida, o título pisca até a resposta.
  const id = pedir?.id;
  useEffect(() => {
    if (!id) return;
    const antes = document.title;
    const t = setInterval(() => { document.title = document.title === antes ? "⚠ MÁXIMA URGÊNCIA" : antes; }, 1200);
    return () => { clearInterval(t); document.title = antes; };
  }, [id]);

  const enviar = async (p: Item, resposta: "sim" | "nao", acao: typeof mudarProvidencia, campos: Record<string, string>, ok: string) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(campos)) f.set(k, v);
    setOcupado(true);
    setErro("");
    const r = await acao({}, f).catch(() => ({ erro: "Não salvou: sem conexão com o portal. Tente de novo." }) as Awaited<ReturnType<typeof acao>>);
    setOcupado(false);
    if (r.erro) setErro(r.erro);
    else { dadas.current.set(p.id + p.limite, { resposta, em: Date.now() }); recado(ok); }
    // Se outro colega assumiu antes, a janela some na leitura seguinte.
    await ler(true);
    router.refresh();
  };

  const abrir = (p: Item) => p.resposta === "sim" ? abrirAba(router, "/mesa", "comigo") : abrirAba(router, "/providencias", "maxima");
  return (
    <>
      {fazendo.map((p) => <AlertaMaxima key={p.id} p={p} aceita aoAceitar={() => {}} aoRecusar={() => {}} aoAbrir={() => abrir(p)} />)}
      {pedir && (
        <AlertaMaxima
          key={pedir.id + pedir.limite}
          p={pedir}
          aceita={false}
          apoio={pedir.apoio}
          fila={pedir.fila}
          aoFechar={pedir.fecha ? () => { setErro(""); fechar(pedir); } : undefined}
          ocupado={ocupado}
          erro={erro}
          aoAceitar={() => pedir.fila
            ? enviar(pedir, "sim", interagirProvidencia, { id: pedir.id, op: "assumir" }, `Você assumiu. ${nomeCurto(pedir.por)} recebe um e-mail.`)
            : pedir.apoio
              ? enviar(pedir, "sim", interagirProvidencia, { id: pedir.id, op: "comentar", nota: "Ciente da máxima urgência." }, "Registrado.")
              : enviar(pedir, "sim", mudarProvidencia, { id: pedir.id, situacao: "andamento" }, `${nomeCurto(pedir.por)} recebe um e-mail avisando que você começou.`)}
          aoRecusar={(motivo) => enviar(pedir, "nao", interagirProvidencia, { id: pedir.id, op: "naoposso", nota: motivo }, `${nomeCurto(pedir.por)} recebe um e-mail com o motivo.`)}
          aoAbrir={() => { if (pedir.fecha) fechar(pedir); abrir(pedir); }}
        />
      )}
    </>
  );
}
