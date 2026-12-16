import { leituraGuardadaDe } from "@/lib/google";

/** Só aparece quando o Google não respondeu e a página usa a última leitura boa. Fica depois das leituras da página. */
export function AvisoLeitura() {
  const em = leituraGuardadaDe();
  if (!em) return null;
  const hora = new Date(em).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return <p className="aviso-leitura" role="status">O Google não respondeu agora. Você está vendo os dados lidos às {hora}. Recarregue em um minuto.</p>;
}
