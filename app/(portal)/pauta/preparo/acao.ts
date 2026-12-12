"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { ehVisitante, perfil } from "@/lib/papel";
import { gravarPreparo, INTIMACAO, ITENS, SITUACOES, type Participante, type Preparo, type Situacao } from "@/lib/preparo";
import { nomesEquipe } from "@/lib/tarefas";

export type EstadoPrep = { ok?: boolean; erro?: string; vez?: number };

function revalidar() {
  for (const p of ["/pauta/preparo", "/", "/magistrado"]) revalidatePath(p);
}

type Base = { id: string; data: string; titulo: string; processo: string };

export async function assumirPreparo(b: Base, forcar = false): Promise<EstadoPrep> {
  const user = await requireUser();
  if (await ehVisitante(user)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(user);
  const r = await gravarPreparo({ op: "assumir", ...b, por: eu.nome, email: user.email, forcar });
  if (r.ok) revalidar();
  return { ...r, vez: Date.now() };
}

export async function atribuirPreparo(b: Base, alvo: string): Promise<EstadoPrep> {
  const user = await requireUser();
  if (await ehVisitante(user)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(user);
  if (!eu.magistrado) return { erro: "Só o juiz atribui a conferência." };
  const nome = String(alvo || "").trim().slice(0, 120);
  if (!nome) return { erro: "Escolha o servidor." };
  const nomes = await nomesEquipe();
  if (!nomes.includes(nome)) return { erro: "Escolha um servidor da lista." };
  const r = await gravarPreparo({ op: "atribuir", ...b, por: eu.nome, email: user.email, alvo: nome });
  if (r.ok) revalidar();
  return { ...r, vez: Date.now() };
}

export async function liberarPreparo(b: Base): Promise<EstadoPrep> {
  const user = await requireUser();
  if (await ehVisitante(user)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(user);
  const r = await gravarPreparo({ op: "liberar", ...b, por: eu.nome, email: user.email });
  if (r.ok) revalidar();
  return { ...r, vez: Date.now() };
}

export async function salvarPreparo(
  b: Base,
  d: { situacao: Situacao; itens: Preparo["itens"]; participantes: Participante[]; obs: string },
): Promise<EstadoPrep> {
  const user = await requireUser();
  if (await ehVisitante(user)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(user);
  if (!(d.situacao in SITUACOES)) return { erro: "Situação inválida." };
  const chaves = new Set<string>(ITENS.map((i) => i.k));
  const itens: Preparo["itens"] = {};
  for (const [k, v] of Object.entries(d.itens || {})) if (chaves.has(k) && ["ok", "pendente", "na"].includes(String(v))) itens[k as keyof typeof itens] = v;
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
  if (d.situacao === "risco" && !String(d.obs || "").trim()) return { erro: "Diga, nas observações, o que coloca a audiência em risco." };
  const r = await gravarPreparo({ op: "salvar", ...b, por: eu.nome, email: user.email, situacao: d.situacao, itens, participantes, obs: String(d.obs || "").slice(0, 1500) });
  if (r.ok) revalidar();
  return { ...r, vez: Date.now() };
}
