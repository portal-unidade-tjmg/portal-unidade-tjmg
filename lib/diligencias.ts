import "server-only";
import { config, demoMode, googleConfigured } from "./config";
import { abaNaoExiste, readSheet } from "./google";

/**
 * Aba "Diligências" da planilha do mural (ainda não criada na planilha real; enquanto não existir, lista vazia).
 * Colunas: ID | Processo | Tipo | Para quem | Oficial | Nº do mandado | Expedida em | Prazo | Situação | Devolvida em
 * Sigilo: "Para quem" é papel (Testemunha 1, Parte autora), nunca nome.
 */
export type Diligencia = {
  id: string; processo: string; tipo: string; paraQuem: string; oficial: string; numero: string;
  expedida: string; prazo: string; situacao: string; devolvida: string;
};

export async function getDiligencias(): Promise<Diligencia[]> {
  if (demoMode || !googleConfigured || !config.sheetMuralId) return [];
  const linhas = await readSheet(config.sheetMuralId, "'Diligências'!A2:J9000", 0).catch((e) => {
    if (abaNaoExiste(e)) return [] as string[][];
    throw e;
  });
  return linhas
    .map((c) => ({
      id: c[0] || "", processo: c[1] || "", tipo: c[2] || "", paraQuem: c[3] || "", oficial: c[4] || "",
      numero: c[5] || "", expedida: c[6] || "", prazo: c[7] || "", situacao: c[8] || "", devolvida: c[9] || "",
    }))
    .filter((d) => d.id);
}
