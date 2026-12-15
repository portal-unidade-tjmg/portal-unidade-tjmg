"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Mantém a página em dia sem recarregar (15/12/2026): ao voltar para a aba do navegador e a cada 2 minutos com ela
 * à vista. Assim, o que o juiz finaliza some da mesa dos servidores que estão com o portal aberto.
 * Não atualiza enquanto a pessoa digita, nem mais de uma vez a cada 15 segundos (limite de leitura da planilha).
 */
export function AtualizarSozinha() {
  const router = useRouter();
  useEffect(() => {
    let ultima = Date.now();
    const atualizar = () => {
      if (document.visibilityState !== "visible" || Date.now() - ultima < 15_000) return;
      if (document.activeElement?.matches("input, textarea, select")) return;
      ultima = Date.now();
      router.refresh();
    };
    const t = setInterval(atualizar, 120_000);
    document.addEventListener("visibilitychange", atualizar);
    window.addEventListener("focus", atualizar);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", atualizar);
      window.removeEventListener("focus", atualizar);
    };
  }, [router]);
  return null;
}
