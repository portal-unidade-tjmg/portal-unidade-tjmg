import type { Metadata } from "next";
import { requireUser } from "@/lib/user";
import { perfil } from "@/lib/papel";
import { getCompromissos, ordenar, proximos } from "@/lib/compromissos";
import { addDays, ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import { CompromissoItem, FormCompromisso, type CompView } from "@/components/Compromissos";
import { TituloPagina } from "@/components/TituloPagina";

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

  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Compromissos" a="Agenda" b="do juiz." />
        <p className="sub">
          Para lembrar o juiz de sessões da Turma Recursal, despachos marcados por telefone, visitas e compromissos externos.
          O que tem horário entra na agenda do juiz e na Pauta.
        </p>
      </div>

      <details className="comp-novo" open={abertos.length === 0}>
        <summary className="btn btn-principal">Registrar compromisso</summary>
        <FormCompromisso />
      </details>

      <section aria-labelledby="prox">
        <h2 id="prox" className="sec">Próximos</h2>
        {!lista && <Vazio tom="erro">Não foi possível ler os compromissos agora. Tente de novo em alguns minutos.</Vazio>}
        {lista && abertos.length === 0 && <Vazio tom="ok">Nenhum compromisso em aberto.</Vazio>}
        {abertos.map((c) => <CompromissoItem key={c.id} c={view(c)} podeEditar={pode(c.email)} hoje={hoje} />)}
      </section>

      {encerrados.length > 0 && (
        <section aria-labelledby="enc">
          <h2 id="enc" className="sec">Cumpridos e cancelados nos últimos 30 dias</h2>
          {encerrados.map((c) => <CompromissoItem key={c.id} c={view(c)} podeEditar={pode(c.email)} hoje={hoje} />)}
        </section>
      )}
    </main>
  );
}
