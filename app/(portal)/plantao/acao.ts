"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/user";
import { COMARCA_DAQUI, acessoPlantao, atualizarExpediente, equipeNaEscala, getListasPlantao, gravarEscala, lancarExpediente, nomeDeEscala } from "@/lib/plantao-expedientes";
import { digitosProc, mascaraProc } from "@/lib/rede-tipos";

export type EstadoPlantao = { ok?: boolean; erro?: string; resumo?: string; repetido?: boolean; valores?: Record<string, string> };

/** Dígitos verificadores do CNJ (módulo 97). Aqui não se exige o "8.13": o plantão recebe processo de outros tribunais. */
const cnjOk = (s: string) => {
  const d = s.replace(/\D/g, "");
  return d.length === 20 && [...(d.slice(0, 7) + d.slice(9) + d.slice(7, 9))].reduce((r, c) => (r * 10 + Number(c)) % 97, 0) === 1;
};

/** Só quem é do plantão grava. Nada do que identifica a pessoa vem do navegador. */
async function quem() {
  const u = await requireUser();
  const a = await acessoPlantao(u);
  return a.naEscala ? a : null;
}

export async function lancar(_: EstadoPlantao, f: FormData): Promise<EstadoPlantao> {
  if (!(await quem())) return { erro: "Só quem está na escala do plantão pode lançar expediente." };
  const listas = await getListasPlantao();
  if (!listas) return { erro: "O Portal ainda não consegue gravar na planilha do plantão. Lance direto na planilha." };
  const t = (k: string) => String(f.get(k) || "").trim().slice(0, 500);
  // Em caso de erro, devolve o que a pessoa já preencheu: o formulário não volta em branco.
  const valores = Object.fromEntries(["entrada", "urgencia", "magistrado", "setor", "servidor", "situacao", "sistema", "obs"].map((k) => [k, t(k)]));
  if (!cnjOk(t("processo"))) return { erro: "O número do processo não confere. Copie os 20 dígitos do sistema.", valores };
  const entrada = t("entrada"), hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entrada) || Number.isNaN(Date.parse(entrada)) || entrada > hoje) return { erro: "Informe a data de entrada (não pode ser no futuro).", valores };
  const campos = [["urgencia", "o tipo de urgência"], ["magistrado", "o magistrado"], ["setor", "o setor"], ["servidor", "o servidor designado"], ["situacao", "a situação"], ["sistema", "o sistema"]] as const;
  for (const [k, rot] of campos) {
    const l = listas[k];
    if (!t(k) || (l.length && !l.includes(t(k)))) return { erro: `Escolha ${rot}.`, valores };
  }
  const processo = mascaraProc(digitosProc(t("processo")));
  const r = await lancarExpediente({ entrada, processo, urgencia: t("urgencia"), magistrado: t("magistrado"), setor: t("setor"), servidor: t("servidor"), situacao: t("situacao"), obs: t("obs"), sistema: t("sistema"), outroPedido: f.get("outroPedido") === "sim" });
  if (!r.ok) return { erro: r.erro || "Não foi possível lançar.", repetido: r.repetido, valores };
  revalidatePath("/plantao"); revalidatePath("/");
  return { ok: true, resumo: `${processo} · ${t("urgencia")} · ${COMARCA_DAQUI}, linha ${r.linha} da planilha.` };
}

/** Muda a situação (e a observação) de um expediente da unidade. Volta para a mesma consulta, com o resultado. */
export async function atualizar(f: FormData) {
  const t = (k: string) => String(f.get(k) || "").trim().slice(0, 500);
  const volta = (q: string) => redirect(`/plantao?v=${encodeURIComponent(t("v") || "comarca")}&${q}`);
  const eu = await quem();
  if (!eu) return volta(`erro=${encodeURIComponent("Só quem está na escala do plantão pode atualizar expediente.")}`);
  const listas = await getListasPlantao();
  if (!listas) return volta(`erro=${encodeURIComponent("O Portal ainda não consegue gravar na planilha do plantão. Atualize direto na planilha.")}`);
  const linha = Number(t("linha")), situacao = t("situacao");
  if (!Number.isInteger(linha) || linha < 7 || !situacao || (listas.situacao.length && !listas.situacao.includes(situacao))) return volta(`erro=${encodeURIComponent("Escolha a situação.")}`);
  const r = await atualizarExpediente({ linha, processo: t("processo"), situacao, obs: f.has("obs") ? t("obs") : undefined, por: eu.nomes[0] });
  revalidatePath("/plantao"); revalidatePath("/");
  return volta(r.ok ? `ok=${linha}` : `erro=${encodeURIComponent(r.erro || "Não foi possível atualizar.")}`);
}

/**
 * Escala: inclui ou retira um servidor do plantão. Só o juiz administrador, a chefia de gabinete e a chefia de
 * secretaria. A pessoa é escolhida na equipe da unidade (nome da ficha); o que vai para a planilha é primeiro e último nome.
 */
export async function escala(f: FormData) {
  const t = (k: string) => String(f.get(k) || "").trim().slice(0, 200);
  const para = t("volta") === "plantao" ? "/plantao" : "/plantao/escala";
  const volta = (q: string) => redirect(`${para}?${q}`);
  const u = await requireUser();
  const a = await acessoPlantao(u);
  if (!a.gestor) return volta(`erro=${encodeURIComponent("A escala é alterada pelo juiz administrador, pela chefia de gabinete e pela chefia de secretaria.")}`);
  const { pessoas, lida } = await equipeNaEscala();
  if (!lida) return volta(`erro=${encodeURIComponent("Não foi possível ler a lista da planilha agora. Nada foi alterado.")}`);
  const p = pessoas.find((x) => x.nome === t("nome"));
  if (!p) return volta(`erro=${encodeURIComponent("Escolha uma pessoa da equipe.")}`);
  const incluir = t("op") === "incluir";
  if (incluir === p.dentro) return volta(`erro=${encodeURIComponent(incluir ? `${p.nome} já está na escala.` : `${p.nome} não está na escala.`)}`);
  if (!incluir && p.abertos) return volta(`erro=${encodeURIComponent(`${p.nome} ainda tem ${p.abertos} expediente(s) em aberto. Passe-os a outra pessoa antes de retirar.`)}`);
  const naPlanilha = incluir ? nomeDeEscala(p.nome) : p.naPlanilha;
  if (incluir && naPlanilha.split(" ").length < 2) return volta(`erro=${encodeURIComponent(`A ficha de ${p.nome} só tem um nome. Complete o nome em Pessoas antes de incluir no plantão.`)}`);
  const r = await gravarEscala(incluir ? "incluirEscala" : "retirarEscala", naPlanilha);
  revalidatePath("/plantao"); revalidatePath("/plantao/escala"); revalidatePath("/");
  return volta(r.ok ? `feito=${encodeURIComponent(`${p.nome} ${incluir ? "entrou na" : "saiu da"} escala do plantão.`)}` : `erro=${encodeURIComponent(r.erro || "Não foi possível alterar a escala.")}`);
}

/**
 * "Assinado": o juiz dá a minuta como assinada com um toque. Só o magistrado do expediente, e só enquanto a linha
 * está "Para assinatura". A situação passa a "Em andamento" (volta à equipe para cumprir e finalizar), e a observação da planilha ganha na frente "Assinado em dd/mm às hh:mm.".
 */
export async function assinado(f: FormData) {
  const t = (k: string) => String(f.get(k) || "").trim().slice(0, 100);
  const volta = (q: string) => redirect(`/plantao?v=mesa&${q}`);
  const a = await acessoPlantao(await requireUser());
  if (!a.juiz) return volta(`erro=${encodeURIComponent("Só o magistrado do expediente marca como assinado.")}`);
  const linha = Number(t("linha"));
  const e = a.meu.assinar.find((x) => x.linha === linha && x.processo === t("processo"));
  if (!e) return volta(`erro=${encodeURIComponent("Este expediente não está mais aguardando a sua assinatura. Confira a lista.")}`);
  const listas = await getListasPlantao();
  if (!listas) return volta(`erro=${encodeURIComponent("O Portal ainda não consegue gravar na planilha do plantão. Atualize direto na planilha.")}`);
  // O juiz só assina: quem finaliza é a equipe.
  const situacao = listas.situacao.find((x) => /^em andamento/i.test(x));
  if (!situacao) return volta(`erro=${encodeURIComponent("A planilha não tem mais essa situação na lista. Atualize pela opção \"Atualizar situação\".")}`);
  const quando = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date()).replace(", ", " às ");
  const obs = `Assinado em ${quando}. ${e.obs}`.trim().slice(0, 500);
  const r = await atualizarExpediente({ linha, processo: e.processo, situacao, obs, qualquerComarca: true, por: a.nomes[0], movimento: "Assinado" });
  revalidatePath("/plantao"); revalidatePath("/");
  return volta(r.ok ? `feito=${encodeURIComponent(`${e.processo}: assinado, agora "${situacao}" na planilha.`)}` : `erro=${encodeURIComponent(r.erro || "Não foi possível gravar na planilha.")}`);
}
