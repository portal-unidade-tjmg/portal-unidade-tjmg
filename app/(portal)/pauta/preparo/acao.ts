"use server";
import { aoVivo, SEM_LEITURA } from "@/lib/google";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { ehVisitante, perfil } from "@/lib/papel";
import { doSetor, gravarPreparo, lerPreparoUm, setorDe } from "@/lib/preparo";
import { completa, INTIMACAO, ITENS_CK, NOME_PERFIL, type Checklist, type Participante, type Preparo, type Situacao } from "@/lib/preparo-tipos";
import { nomesEquipe } from "@/lib/tarefas";

export type EstadoPrep = { ok?: boolean; erro?: string; vez?: number };

function revalidar() {
  for (const p of ["/pauta/preparo", "/", "/magistrado", "/mesa"]) revalidatePath(p);
}

type Base = { id: string; data: string; titulo: string; processo: string; crime?: boolean };
const LEITURA = "Juiz visitante tem acesso somente de leitura.";
const LOG_MAX = 300;

const agoraTxt = () => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
};

/** Lê o preparo agora, aplica a mudança na checklist e grava, preservando participantes e observações. */
async function mudarChecklist(
  b: Base,
  f: (c: Checklist, p: Preparo, eu: { nome: string; setor: string; magistrado: boolean; em: string }) => { erro?: string; acao: string; situacao?: Situacao } ,
): Promise<EstadoPrep> {
  const user = await requireUser();
  if (await ehVisitante(user)) return { erro: LEITURA, vez: Date.now() };
  const eu = await perfil(user);
  const setor = eu.magistrado ? "Juiz" : await setorDe(user.email, eu.nome);
  // Sem leitura, não grava: um checklist em branco cobriria o que já foi marcado.
  const p = await aoVivo(() => lerPreparoUm(b.id, Boolean(b.crime)));
  if (!p) return { erro: SEM_LEITURA, vez: Date.now() };
  const c: Checklist = structuredClone(p.check);
  const em = agoraTxt();
  const r = f(c, p, { nome: eu.nome, setor, magistrado: eu.magistrado, em });
  if (r.erro) return { erro: r.erro, vez: Date.now() };
  c.log = [{ em, por: eu.nome, acao: r.acao }, ...c.log].slice(0, LOG_MAX);
  let situacao: Situacao = r.situacao || p.situacao;
  if (situacao === "pendente") situacao = "conferencia";
  const g = await gravarPreparo({ op: "salvar", id: b.id, data: b.data, titulo: b.titulo, processo: b.processo, por: eu.nome, email: user.email, situacao, itens: c, participantes: p.participantes, obs: p.obs });
  if (g.ok) revalidar();
  return { ...g, vez: Date.now() };
}

/** Marca (ok), desmarca (limpar), dispensa (na) ou volta a aplicar (aplica) um item. */
export async function marcarItem(b: Base, id: string, op: "ok" | "limpar" | "na" | "aplica"): Promise<EstadoPrep> {
  const it = ITENS_CK[id];
  if (!it) return { erro: "Item inválido." };
  return mudarChecklist(b, (c, p, eu) => {
    if (it.se && !c.perfil.includes(it.se)) return { erro: "Este item não se aplica pelo perfil da audiência.", acao: "" };
    if (op === "na" && !eu.magistrado && !doSetor(eu.setor, it.setor, Boolean(b.crime)))
      return { erro: `Só quem é ${it.setor === "Gabinete" ? "do Gabinete" : "da Secretaria"} marca "não se aplica" nesta tarefa.`, acao: "" };
    const antes = c.m[id]?.s;
    let acao = "";
    if (op === "ok") { c.m[id] = { s: "ok", por: eu.nome, em: eu.em }; acao = `marcou: ${it.txt}`; }
    else if (op === "na") { c.m[id] = { s: "na", por: eu.nome, em: eu.em }; acao = `marcou não se aplica: ${it.txt}`; }
    else {
      if (!antes) return { erro: "Este item já estava em aberto.", acao: "" };
      delete c.m[id];
      acao = op === "aplica" ? `voltou a aplicar: ${it.txt}` : `desmarcou: ${it.txt}`;
    }
    // desfazer um item da audiência pronta tira a marca de pronta
    if (p.situacao === "pronta" && (op === "limpar" || op === "aplica")) return { acao: acao + " (a audiência deixou de estar pronta)", situacao: "conferencia" };
    return { acao };
  });
}

/** Liga ou desliga uma chave do perfil (só a Secretaria da audiência e o juiz). */
export async function mudarPerfil(b: Base, chave: string, ligar: boolean): Promise<EstadoPrep> {
  if (!(chave in NOME_PERFIL)) return { erro: "Perfil inválido." };
  return mudarChecklist(b, (c, p, eu) => {
    if (!eu.magistrado && !doSetor(eu.setor, "Secretaria", Boolean(b.crime))) return { erro: "O perfil da audiência fica com a Secretaria.", acao: "" };
    const tem = c.perfil.includes(chave);
    if (tem === ligar) return { erro: "O perfil já estava assim.", acao: "" };
    c.perfil = ligar ? [...c.perfil, chave] : c.perfil.filter((x) => x !== chave);
    const acao = `perfil: ${ligar ? "com" : "sem"} ${NOME_PERFIL[chave].toLowerCase()}`;
    if (p.situacao === "pronta" && ligar && !completa(c)) return { acao: acao + " (a audiência deixou de estar pronta)", situacao: "conferencia" };
    return { acao };
  });
}

/** Conferência final: só com a checklist completa. */
export async function marcarPronta(b: Base): Promise<EstadoPrep> {
  return mudarChecklist(b, (c) => {
    if (!completa(c)) return { erro: "Ainda há itens em aberto.", acao: "" };
    return { acao: "marcou a audiência como pronta (conferência final)", situacao: "pronta" };
  });
}
export async function reabrirPreparo(b: Base): Promise<EstadoPrep> {
  return mudarChecklist(b, (_c, p) => (p.situacao !== "pronta" ? { erro: "A audiência não estava pronta.", acao: "" } : { acao: "reabriu o preparo", situacao: "conferencia" }));
}

export async function assumirPreparo(b: Base, forcar = false): Promise<EstadoPrep> {
  const user = await requireUser();
  if (await ehVisitante(user)) return { erro: LEITURA };
  const eu = await perfil(user);
  const r = await gravarPreparo({ op: "assumir", id: b.id, data: b.data, titulo: b.titulo, processo: b.processo, por: eu.nome, email: user.email, forcar });
  if (r.ok) revalidar();
  return { ...r, vez: Date.now() };
}

export async function atribuirPreparo(b: Base, alvo: string): Promise<EstadoPrep> {
  const user = await requireUser();
  if (await ehVisitante(user)) return { erro: LEITURA };
  const eu = await perfil(user);
  if (!eu.magistrado) return { erro: "Só o juiz atribui a conferência." };
  const nome = String(alvo || "").trim().slice(0, 120);
  if (!nome) return { erro: "Escolha o servidor." };
  const nomes = await nomesEquipe();
  if (!nomes.includes(nome)) return { erro: "Escolha um servidor da lista." };
  const r = await gravarPreparo({ op: "atribuir", id: b.id, data: b.data, titulo: b.titulo, processo: b.processo, por: eu.nome, email: user.email, alvo: nome });
  if (r.ok) revalidar();
  return { ...r, vez: Date.now() };
}

export async function liberarPreparo(b: Base): Promise<EstadoPrep> {
  const user = await requireUser();
  if (await ehVisitante(user)) return { erro: LEITURA };
  const eu = await perfil(user);
  const r = await gravarPreparo({ op: "liberar", id: b.id, data: b.data, titulo: b.titulo, processo: b.processo, por: eu.nome, email: user.email });
  if (r.ok) revalidar();
  return { ...r, vez: Date.now() };
}

/** Participantes, observações e risco de redesignação (a checklist é lida de novo e mantida). */
export async function salvarPreparo(b: Base, d: { risco: boolean; participantes: Participante[]; obs: string }): Promise<EstadoPrep> {
  const user = await requireUser();
  if (await ehVisitante(user)) return { erro: LEITURA };
  const eu = await perfil(user);
  const participantes = (d.participantes || [])
    .slice(0, 40)
    .map((p) => ({
      papel: String(p.papel || "").slice(0, 40),
      nome: String(p.nome || "").trim().slice(0, 120),
      forma: String(p.forma || "").slice(0, 40),
      intimacao: (String(p.intimacao) in INTIMACAO ? p.intimacao : "pendente") as Participante["intimacao"],
      obs: String(p.obs || "").trim().slice(0, 200),
    }))
    .filter((p) => p.nome || p.obs);
  const obs = String(d.obs || "").slice(0, 1500);
  if (d.risco && !obs.trim()) return { erro: "Diga, nas observações, o que coloca a audiência em risco." };
  // Sem leitura, não grava: um checklist em branco cobriria o que já foi marcado.
  const p = await aoVivo(() => lerPreparoUm(b.id, Boolean(b.crime)));
  if (!p) return { erro: SEM_LEITURA, vez: Date.now() };
  const situacao: Situacao = d.risco ? "risco" : p.situacao === "risco" || p.situacao === "pendente" ? "conferencia" : p.situacao;
  const r = await gravarPreparo({ op: "salvar", id: b.id, data: b.data, titulo: b.titulo, processo: b.processo, por: eu.nome, email: user.email, situacao, itens: p.check, participantes, obs });
  if (r.ok) revalidar();
  return { ...r, vez: Date.now() };
}
