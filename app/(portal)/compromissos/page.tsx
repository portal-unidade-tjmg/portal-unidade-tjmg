import type { Metadata } from "next";
import { requireUser } from "@/lib/user";
import { perfil } from "@/lib/papel";
import { getCompromissos, ordenar, proximos } from "@/lib/compromissos";
import { addDays, ddmm, ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import { CompromissoItem, FormCompromisso, type CompView } from "@/components/Compromissos";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { CabPagina } from "@/components/CabPagina";

export const metadata: Metadata = { title: "Compromissos" };

export default async function Compromissos() {
  const u = await requireUser();
  const [eu, lista] = await Promise.all([perfil(u), seguro(getCompromissos())]);
  const hoje = ymd();
  const meu = u.email.toLowerCase();
  const view = (c: Awaited<ReturnType<typeof getCompromissos>>[number]): CompView => {
    const { email: _e, ...resto } = c;
    return resto;
  };
  const abertos = lista ? proximos(lista) : [];
  const desde = addDays(hoje, -30);
  const encerrados = lista ? ordenar(lista.filter((c) => c.situacao !== "aberto" && c.data >= desde)).reverse() : [];
  const pode = (email: string) => eu.magistrado || email === meu;

  const fim = addDays(hoje, 7);
  const item = (l: typeof abertos) => <div className="ap-c">{l.map((c) => <CompromissoItem key={c.id} c={view(c)} podeEditar={pode(c.email)} hoje={hoje} />)}</div>;
  const passados = abertos.filter((c) => c.data < hoje);
  const semana = abertos.filter((c) => c.data >= hoje && c.data <= fim);
  const depois = abertos.filter((c) => c.data > fim);
  const cumpridos = encerrados.filter((c) => c.situacao === "concluido");
  const cancelados = encerrados.filter((c) => c.situacao === "cancelado");
  const quando = (c: (typeof abertos)[number]) => `${c.data === hoje ? "Hoje" : c.data === addDays(hoje, 1) ? "Amanhã" : ddmm(c.data)}${c.inicio ? ` às ${c.inicio}` : ""}: ${c.titulo}`;
  const abas: AbaPaisagem[] = [
    ...(passados.length ? [{ id: "passados", titulo: "Passaram sem baixa", n: passados.length, resumo: "Marque como cumprido ou cancele", alerta: "Falta dar baixa", conteudo: item(passados) }] : []),
    { id: "semana", tambem: ["prox"], titulo: "Nos próximos 7 dias", n: semana.length, resumo: semana[0] ? quando(semana[0]) : "Nada marcado.", alerta: semana.some((c) => c.data === hoje) ? "Há compromisso hoje" : undefined, conteudo: item(semana) },
    { id: "depois", titulo: "Mais adiante", n: depois.length, resumo: depois[0] ? quando(depois[0]) : "Nada marcado.", conteudo: item(depois) },
    { id: "cumpridos", tambem: ["enc"], titulo: "Cumpridos", n: cumpridos.length, resumo: "Nos últimos 30 dias", conteudo: item(cumpridos) },
    { id: "cancelados", titulo: "Cancelados", n: cancelados.length, resumo: "Nos últimos 30 dias", conteudo: item(cancelados) },
  ];

  return (
    <main className="pagina">
      <CabPagina titulo="Compromissos" sub="O que o juiz tem fora das audiências: Turma Recursal, despachos por telefone, visitas. O que tem horário entra na agenda dele e na Pauta." />
      <div className="pag-abas">
        <details className="comp-novo">
          <summary className="btn btn-principal">Registrar compromisso</summary>
          <FormCompromisso />
        </details>
        {!lista && <Vazio tom="erro">Não foi possível ler os compromissos agora. Tente de novo em alguns minutos.</Vazio>}
        {lista && <AbasPaisagem abas={abas} rotulo="Compromissos do juiz" />}
      </div>
    </main>
  );
}
