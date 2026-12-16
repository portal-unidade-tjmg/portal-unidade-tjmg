"use server";
import { aoVivo, SEM_LEITURA } from "@/lib/google";
import { agoraBR } from "@/lib/maxima";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/user";
import { auxiliaOJuiz, ehVisitante, perfil as perfilDe } from "@/lib/papel";
import { nomesEquipe, nomesJuizes } from "@/lib/tarefas";
import { getFichas, setoresProvidencia, substitui } from "@/lib/pessoas";
import { aberta, getProvidencias, gravarProvidencia, ORIGENS, SITUACOES_PROV, type SituacaoProv } from "@/lib/providencias";
import { jaEncaminhada, MARCA_ASSINATURA, semIcone, type DadosAssinatura } from "@/lib/assinatura-prov";
import { enviarParaAssinatura, opcoesPedido, pedidoExiste } from "@/lib/pedidoAssinatura";
import { getComandos, getEventos, gravarEvento, participaDoEvento } from "@/lib/eventos";

export type EstadoProv = { ok?: boolean; erro?: string; msg?: string; vez?: number; avisado?: number };

/** Aqui, quem trabalha na mesa do juiz (lib/papel, `auxiliaOJuiz`) decide como ele; o histórico guarda o nome de quem agiu. */
async function perfil(u: Awaited<ReturnType<typeof requireUser>>) {
  const eu = await perfilDe(u);
  return eu.magistrado || eu.visitante ? eu : { ...eu, magistrado: await auxiliaOJuiz(u) };
}

const t = (f: FormData, k: string, max = 300) => String(f.get(k) || "").trim().slice(0, max);

function revalidar() {
  for (const p of ["/providencias", "/mesa", "/", "/magistrado", "/chefia"]) revalidatePath(p);
  revalidatePath("/eventos/[id]", "page");
}

/** Quem pediu (ou o juiz) pode conferir, reabrir, finalizar, cancelar e editar. */
function podeConferir(eu: { nome: string; magistrado: boolean }, p: { por: string }) {
  return eu.magistrado || p.por === eu.nome;
}

const lerAssinatura = (f: FormData): DadosAssinatura => ({
  ato: t(f, "assinAto", 80),
  urgencia: t(f, "assinUrgencia", 80),
  destino: t(f, "assinDestino") === "conferencia" ? "conferencia" : "juiz",
});

function lerCampos(f: FormData) {
  const para = t(f, "para", 120);
  const apoios = [...new Set(f.getAll("apoios").map((x) => String(x).trim().slice(0, 120)).filter(Boolean))].filter((n) => n !== para).slice(0, 10);
  return {
    apoios,
    para,
    setor: t(f, "setor", 120),
    processo: t(f, "processo", 40),
    origem: t(f, "origem", 40),
    comando: t(f, "comando", 80),
    sistema: t(f, "sistema", 20),
    descricao: t(f, "descricao", 2000),
    prazo: t(f, "prazo", 10),
    urgente: t(f, "urgente") === "1" || ["urgente", "maxima"].includes(t(f, "urgencia")),
    limite: t(f, "urgencia") === "maxima" ? `${agoraBR().dia}T${t(f, "limite", 5)}` : "",
    assinatura: t(f, "assinar") === "1" ? lerAssinatura(f) : null,
  };
}

async function validar(d: ReturnType<typeof lerCampos>) {
  if (!d.para && !d.setor) return "Escolha um colaborador ou um setor.";
  if (d.para && d.setor) return "Escolha um colaborador OU um setor, não os dois.";
  // O destinatário pode ser um servidor ou um juiz (antes de 15/12/2026 o formulário oferecia o juiz e a gravação recusava).
  if (d.para && !(await nomesEquipe()).includes(d.para) && !(await nomesJuizes()).includes(d.para)) return "Destinatário não encontrado na equipe.";
  if (d.setor && !(await setoresProvidencia()).includes(d.setor)) return "Setor não encontrado.";
  if (!d.descricao) return "Descreva a providência.";
  if (d.origem && !(ORIGENS as readonly string[]).includes(d.origem)) return "Origem inválida.";
  if (d.prazo && !/^\d{4}-\d{2}-\d{2}$/.test(d.prazo)) return "Prazo inválido.";
  if (d.comando && !(await getComandos()).includes(d.comando)) return "Comando fora do catálogo. Recarregue a página.";
  if (d.sistema && !["eproc", "PJe", "SEEU", "SEI", "BNMP", "Depox"].includes(d.sistema)) return "Justiça/sistema inválido.";
  if (d.apoios.length && !d.para) return "Apoios valem só quando o destino é uma pessoa.";
  if (d.apoios.length) {
    const nomes = await nomesEquipe();
    for (const a of d.apoios) if (!nomes.includes(a)) return `Apoio não encontrado na equipe: ${a}.`;
  }
  return "";
}

/** Qualquer servidor logado pede uma providência — a um colaborador ou a um setor inteiro. */
export async function pedirProvidencia(antes: EstadoProv, f: FormData): Promise<EstadoProv> {
  const u = await requireUser();
  if (await ehVisitante(u)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(u);
  const d = lerCampos(f);
  const erro = await validar(d);
  if (erro) return { erro };
  const id = t(f, "id", 40);
  if (d.limite) {
    // Na edição sem mexer no horário, vale o que já estava (mesmo que tenha passado).
    const antigo = id ? (await getProvidencias().catch(() => [])).find((p) => p.id === id)?.limite : "";
    if (antigo && antigo.slice(11) === d.limite.slice(11)) d.limite = antigo;
    else {
      if (!/T([01]\d|2[0-3]):[0-5]\d$/.test(d.limite)) return { erro: "Informe o horário-limite da máxima urgência." };
      const agora = agoraBR();
      if (d.limite <= `${agora.dia}T${agora.hora}`) return { erro: "O horário-limite já passou. Escolha um horário ainda de hoje." };
    }
    if (!d.prazo) d.prazo = d.limite.slice(0, 10);
  }
  if (id) {
    const lidas = await aoVivo(getProvidencias);
    if (!lidas) return { erro: SEM_LEITURA };
    const atual = lidas.find((p) => p.id === id);
    if (!atual) return { erro: "Providência não encontrada. Recarregue a página." };
    if (!podeConferir(eu, atual)) return { erro: "Só quem pediu (ou o juiz) pode editar." };
    if (!aberta(atual)) return { erro: "Esta providência já foi encerrada." };
    // Pedido a setor (16/12/2026): quem escreveu corrige enquanto ninguém assumiu. O setor de destino não muda.
    if (atual.setorDestino) {
      if (atual.responsavel) return { erro: `${atual.responsavel} já assumiu. Use “Responder” para complementar.` };
      if (d.setor !== atual.setorDestino) return { erro: "O setor não muda na edição; cancele e peça de novo." };
    } else if (d.setor) return { erro: "Não dá para transformar em providência de setor; cancele e peça de novo." };
    const mudou: string[] = [];
    if (atual.para !== d.para) mudou.push(`destinatário: ${atual.para} → ${d.para}`);
    if (atual.descricao !== d.descricao) mudou.push("texto");
    if ((atual.processo || "") !== d.processo) mudou.push("processo");
    if ((atual.prazo || "") !== d.prazo) mudou.push("prazo");
    if (atual.limite !== d.limite) mudou.push(d.limite ? `máxima urgência, até ${d.limite.slice(11)}` : "máxima urgência retirada");
    if (atual.urgente !== d.urgente) mudou.push(d.urgente ? "marcada urgente" : "urgência retirada");
    if ((atual.sistema || "") !== d.sistema) mudou.push("sistema");
    if ((atual.origem || "") !== d.origem) mudou.push("origem");
    if (atual.apoios.join("; ") !== d.apoios.join("; ")) mudou.push(d.apoios.length ? `apoios: ${d.apoios.join(" · ")}` : "apoios retirados");
    if (JSON.stringify(atual.assinatura) !== JSON.stringify(d.assinatura)) mudou.push(d.assinatura ? "dados da assinatura" : "não vai mais para assinatura");
    if (!mudou.length) return { erro: "Nada foi alterado." };
    const r = await gravarProvidencia("editar", { id, ...d, nota: "Alterado: " + mudou.join(", "), anterior: atual.para, por: eu.nome });
    if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
    revalidar();
    return { ok: true, vez: (antes.vez || 0) + 1, avisado: r.avisado };
  }
  // Evento (Providências 3.0): um existente, ou "novo" criado junto com o pedido.
  let eventoId = t(f, "evento", 40);
  if (eventoId === "novo") {
    const nome = t(f, "eventoNome", 80);
    if (!nome) return { erro: "Dê um nome ao evento." };
    const dataEv = t(f, "eventoData", 10);
    if (dataEv && !/^\d{4}-\d{2}-\d{2}$/.test(dataEv)) return { erro: "Data do evento inválida." };
    const ev = await gravarEvento("criar", { por: eu.nome, nome, processo: d.processo, data: dataEv, grande: t(f, "eventoGrande") === "1" });
    if (!ev.ok || !ev.id) return { erro: ev.erro || "Não foi possível criar o evento." };
    eventoId = ev.id;
  } else if (eventoId && !((await getEventos().catch(() => null)) || [{ id: eventoId }]).some((e) => e.id === eventoId)) {
    return { erro: "Evento não encontrado. Recarregue a página." };
  }
  const r = await gravarProvidencia("criar", { ...d, eventoId, por: eu.nome });
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  revalidar();
  return { ok: true, vez: (antes.vez || 0) + 1, avisado: r.avisado };
}

/**
 * Colaborador: em andamento, cumprida (vai para a conferência de quem pediu).
 * Quem pediu (ou o juiz): reabrir para ajuste (com observação), finalizar, cancelar.
 */
export async function mudarProvidencia(antes: EstadoProv, f: FormData): Promise<EstadoProv> {
  const u = await requireUser();
  if (await ehVisitante(u)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(u);
  const id = t(f, "id", 40);
  const situacao = t(f, "situacao") as SituacaoProv;
  const nota = t(f, "nota", 1000);
  if (!(situacao in SITUACOES_PROV)) return { erro: "Situação inválida." };
  const lidas = await aoVivo(getProvidencias);
  if (!lidas) return { erro: SEM_LEITURA };
  const atual = lidas.find((p) => p.id === id);
  if (!atual) return { erro: "Providência não encontrada. Recarregue a página." };
  // Substituto (14/12/2026): age nas providências do titular mesmo com ele presente — às vezes o site e a realidade
  // têm uma janela de diferença. O histórico registra "substituindo Fulano".
  const titular = atual.responsavel || atual.para;
  const comoSubst = !!titular && titular !== eu.nome && substitui(eu.nome, titular, await getFichas().catch(() => []));
  const minha = atual.para === eu.nome || atual.responsavel === eu.nome || comoSubst;
  const doServidor: SituacaoProv[] = ["andamento", "aguardando", "cumprida"];
  const doJuiz: SituacaoProv[] = ["ajuste", "finalizada", "cancelada"];
  if (doServidor.includes(situacao)) {
    if (!minha && !podeConferir(eu, atual)) return { erro: "Esta providência é de outra pessoa." };
    if (!["pendente", "andamento", "aguardando", "ajuste"].includes(atual.situacao)) return { erro: "Esta providência já foi cumprida ou encerrada." };
  } else if (doJuiz.includes(situacao)) {
    if (!podeConferir(eu, atual)) return { erro: "Só quem pediu (ou o juiz) pode reabrir, finalizar ou cancelar." };
    if (situacao === "ajuste" && !nota) return { erro: "Diga o que precisa ser ajustado." };
  } else {
    return { erro: "Ação inválida." };
  }
  const marca = comoSubst && atual.para !== eu.nome && atual.responsavel !== eu.nome ? `substituindo ${titular}` : "";
  const r = await gravarProvidencia("situacao", { id, situacao, nota: [nota, marca].filter(Boolean).join(" · ") || undefined, por: eu.nome });
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  revalidar();
  return { ok: true, vez: (antes.vez || 0) + 1 };
}

/**
 * O canal da providência: assumir (fila do setor), responder (comentário no histórico)
 * e devolver ao setor. Tudo fica visível a quem pediu, ao setor e ao magistrado.
 */
export async function interagirProvidencia(antes: EstadoProv, f: FormData): Promise<EstadoProv> {
  const u = await requireUser();
  if (await ehVisitante(u)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(u);
  const id = t(f, "id", 40);
  const op = t(f, "op", 20);
  const nota = t(f, "nota", 1000);
  const alvo = t(f, "alvo", 120);
  const lidas = await aoVivo(getProvidencias);
  if (!lidas) return { erro: SEM_LEITURA };
  const atual = lidas.find((p) => p.id === id);
  if (!atual) return { erro: "Providência não encontrada. Recarregue a página." };
  const emAberto = ["pendente", "andamento", "aguardando", "ajuste"].includes(atual.situacao);
  if (op === "atribuir") {
    // Pedido do juiz (12/12): na providência de setor, além do assumir espontâneo,
    // o juiz atribui a um servidor determinado.
    if (!eu.magistrado) return { erro: "Só o juiz atribui a providência a um servidor." };
    if (!atual.setorDestino) return { erro: "Esta providência já tem destinatário certo." };
    if (atual.responsavel) return { erro: `Já está com ${atual.responsavel}. Peça a devolução ao setor antes de atribuir.` };
    if (!emAberto) return { erro: "Esta providência já foi cumprida ou encerrada." };
    if (!alvo || !(await nomesEquipe()).includes(alvo)) return { erro: "Escolha um servidor da equipe." };
  } else if (op === "apoio") {
    // Pedido do juiz (12/12): vincular alguém a uma tarefa já comunicada entre os servidores.
    if (!eu.magistrado) return { erro: "Só o juiz vincula apoio por aqui; quem pediu usa o Editar." };
    if (!emAberto) return { erro: "Esta providência já foi cumprida ou encerrada." };
    if (!alvo || !(await nomesEquipe()).includes(alvo)) return { erro: "Escolha um servidor da equipe." };
    if (alvo === atual.para || alvo === atual.responsavel) return { erro: `${alvo} já é o responsável por esta providência.` };
    if (atual.apoios.includes(alvo)) return { erro: `${alvo} já está como apoio.` };
  } else if (op === "assumir") {
    if (!atual.setorDestino) return { erro: "Esta providência já tem destinatário certo." };
    if (atual.responsavel && atual.responsavel !== eu.nome) return { erro: `Já assumida por ${atual.responsavel}.` };
    if (!["pendente", "andamento", "aguardando", "ajuste"].includes(atual.situacao)) return { erro: "Esta providência já foi cumprida ou encerrada." };
  } else if (op === "naoposso") {
    if (!atual.limite || !emAberto) return { erro: "Esta providência não está mais com máxima urgência." };
    if (!nota) return { erro: "Diga o motivo." };
  } else if (op === "comentar") {
    if (!nota) return { erro: "Escreva a mensagem." };
  } else if (op === "devolver") {
    if (!atual.setorDestino) return { erro: "Esta providência não é de setor." };
    if (atual.responsavel !== eu.nome && !eu.magistrado) return { erro: "Só quem assumiu (ou o juiz) pode devolver ao setor." };
  } else {
    return { erro: "Ação inválida." };
  }
  const r = await gravarProvidencia(op as "assumir" | "comentar" | "devolver" | "atribuir" | "apoio" | "naoposso", { id, nota: nota || undefined, alvo: alvo || undefined, por: eu.nome });
  if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  revalidar();
  return { ok: true, vez: (antes.vez || 0) + 1, avisado: r.avisado };
}

/**
 * A equipe do evento (lógica de projeto): o criador, a chefia ou o juiz atrelam e
 * retiram servidores e decidem os pedidos de acompanhamento; qualquer servidor
 * pode pedir para acompanhar. Quem está na equipe vê tudo do evento.
 */
export async function equipeEvento(antes: EstadoProv, f: FormData): Promise<EstadoProv> {
  const u = await requireUser();
  if (await ehVisitante(u)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(u);
  const id = t(f, "id", 40);
  const op = t(f, "op", 20) as "equipe" | "acompanhar" | "aprovar" | "recusar" | "encerrar";
  const quem = t(f, "quem", 120);
  const acaoEq = t(f, "acaoEq", 10) as "incluir" | "retirar";
  const lidos = await aoVivo(getEventos);
  if (!lidos) return { erro: SEM_LEITURA };
  const ev = lidos.find((e) => e.id === id);
  if (!ev) return { erro: "Evento não encontrado. Recarregue a página." };
  const gerencia = eu.magistrado || eu.chefia || ev.criadoPor === eu.nome;
  if (op === "acompanhar") {
    if (participaDoEvento(ev, eu.nome)) return { erro: "Você já está na equipe." };
    const r = await gravarEvento("acompanhar", { por: eu.nome, id, quem: eu.nome });
    if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  } else if (op === "equipe" || op === "aprovar" || op === "recusar" || op === "encerrar") {
    if (!gerencia) return { erro: op === "encerrar" ? "Só quem criou o evento, a chefia ou o juiz podem encerrar." : "Só quem criou o evento, a chefia ou o juiz mexem na equipe." };
    if (op !== "encerrar" && !quem) return { erro: "Diga quem." };
    if (op === "equipe" && acaoEq === "incluir" && !(await nomesEquipe()).includes(quem)) return { erro: "Pessoa não encontrada na equipe da unidade." };
    const r = await gravarEvento(op, { por: eu.nome, id, quem, acaoEq });
    if (!r.ok) return { erro: r.erro || "Não foi possível salvar." };
  } else {
    return { erro: "Ação inválida." };
  }
  revalidar();
  return { ok: true, vez: (antes.vez || 0) + 1 };
}

/** Opções do formulário de assinaturas, para a janela que abre na providência. */
export async function opcoesAssinatura() {
  await requireUser();
  return opcoesPedido();
}

/**
 * Encaminha para a assinatura o documento de uma providência (15/12/2026): o que já está no pedido não se pergunta
 * de novo. Se ainda não estava cumprida, fica cumprida no mesmo gesto.
 */
export async function encaminharAssinatura(antes: EstadoProv, f: FormData): Promise<EstadoProv> {
  const u = await requireUser();
  if (await ehVisitante(u)) return { erro: "Juiz visitante tem acesso somente de leitura." };
  const eu = await perfil(u);
  const lidas = await aoVivo(getProvidencias);
  if (!lidas) return { erro: SEM_LEITURA };
  const p = lidas.find((x) => x.id === t(f, "id", 40));
  if (!p) return { erro: "Providência não encontrada. Recarregue a página." };
  const titular = p.responsavel || p.para;
  const comoSubst = !!titular && titular !== eu.nome && substitui(eu.nome, titular, await getFichas().catch(() => []));
  if (titular !== eu.nome && p.para !== eu.nome && p.por !== eu.nome && !comoSubst) return { erro: "Esta providência é de outra pessoa." };
  if (p.situacao === "finalizada" || p.situacao === "cancelada") return { erro: "Esta providência já foi encerrada." };
  if (jaEncaminhada(p) && t(f, "denovo") !== "1") return { erro: "Este documento já foi encaminhado para assinatura." };

  const porFora = t(f, "porFora") === "1";
  const a = p.assinatura;
  const campos = {
    destino: t(f, "assinDestino") || a?.destino || "juiz",
    nome: eu.nome,
    sistema: t(f, "sistema", 40) || p.sistema,
    sistemaOutro: "",
    processo: t(f, "processo", 60) || p.processo.trim(),
    ato: t(f, "assinAto", 80) || a?.ato || "",
    atoOutro: "",
    urgencia: t(f, "assinUrgencia", 80) || a?.urgencia || "",
    obs: t(f, "obs", 300),
  };
  if (porFora) {
    if (!p.processo.trim()) return { erro: "Esta providência não tem o número do processo, então não dá para achar o pedido. Use “Encaminhar para assinatura”." };
    const existe = await pedidoExiste(p.processo, p.em);
    if (existe === null) return { erro: SEM_LEITURA };
    if (!existe) return { erro: "Não há pedido de assinatura deste processo na fila do juiz. Use “Encaminhar para assinatura”; se acabou de pedir, aguarde um minuto e tente de novo." };
  } else {
    const erro = await enviarParaAssinatura(campos, u.email);
    if (erro) return { erro };
  }
  const conf = campos.destino === "conferencia";
  const nota = [
    porFora ? `${MARCA_ASSINATURA} (pedido feito fora da providência)` : `${MARCA_ASSINATURA}${conf ? ", com conferência da chefia" : ""}: ${campos.ato} · ${semIcone(campos.urgencia)} · processo ${campos.processo}`,
    comoSubst ? `substituindo ${titular}` : "",
  ].filter(Boolean).join(" · ");
  const r = p.situacao === "cumprida"
    ? await gravarProvidencia("comentar", { id: p.id, nota, por: eu.nome })
    : await gravarProvidencia("situacao", { id: p.id, situacao: "cumprida", nota, por: eu.nome });
  revalidar();
  revalidatePath("/assinaturas");
  if (!r.ok) return porFora ? { erro: r.erro || "Não foi possível salvar." } : { ok: true, msg: "O pedido de assinatura foi enviado, mas a providência não pôde ser atualizada. Não envie de novo: marque-a como cumprida e use “Já está na fila de assinaturas”." };
  return { ok: true, vez: (antes.vez || 0) + 1, msg: porFora ? "Registrado." : conf ? "Enviada para a conferência da Chefe de Secretaria. Conferida, entra sozinha na fila do juiz." : "Enviada para a fila de assinaturas do juiz." };
}
