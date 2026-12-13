import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { ehAdmin } from "@/lib/papel";
import { getMural } from "@/lib/dados";
import { ddmm } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import { feriasDe, getAdvogados, getFichas, semAcento, type Ficha } from "@/lib/pessoas";
import { FormAdvogado, FormFicha, RemoverAdvogado, RemoverPessoa, type FichaView } from "@/components/Pessoas";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Pessoas" };
export const dynamic = "force-dynamic";

type Aba = "equipe" | "sem" | "adv";

function Parabens({ f }: { f: Ficha }) {
  if (!f.dia || !f.mes) return <span className="etq-c cinza">Sem aniversário</span>;
  if (f.naoExibir) return <span className="etq-c cinza">Não exibir</span>;
  if (!f.email) return <span className="etq-c cinza">Só na lista do mês</span>;
  if (!f.confirmado) return <span className="etq-c ambar">Confirmar aniversário</span>;
  return <span className="etq-c verde">Parabéns confirmado</span>;
}

const view = ({ linha: _l, ...f }: Ficha): FichaView => f;

export default async function Pessoas({ searchParams }: { searchParams: Promise<{ aba?: string; q?: string }> }) {
  const u = await requireUser();
  if (!ehAdmin(u)) {
    return (
      <main className="pagina">
        <TituloPagina etq="Pessoas" a="Fichas" b="da equipe." />
        <Vazio>Esta área é só do administrador do portal.</Vazio>
      </main>
    );
  }
  const sp = await searchParams;
  const aba: Aba = sp.aba === "sem" ? "sem" : sp.aba === "adv" ? "adv" : "equipe";
  const q = semAcento(String(sp.q || "")).slice(0, 60);
  const [fichas, advs, mural] = await Promise.all([seguro(getFichas(0)), getAdvogados(), seguro(getMural())]);
  const todas = fichas || [];
  const ferias = mural?.ferias || [];
  const meu = u.email.toLowerCase();
  const filtra = (f: Ficha) => !q || [f.nome, f.apelido, f.email, f.setor, f.cargo].some((x) => semAcento(x).includes(q));
  const comAcesso = todas.filter((f) => f.perfil);
  const semAcesso = todas.filter((f) => !f.perfil);
  const lista = (aba === "equipe" ? comAcesso : semAcesso).filter(filtra);
  const advLista = (advs || []).filter((a) => !q || semAcento(`${a.nome} ${a.email} ${a.oab}`).includes(q)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const pendentes = comAcesso.filter((f) => f.dia && f.email && !f.confirmado && !f.naoExibir).length;
  const avisos = todas.filter((f) => f.obs).length;
  const abas: [Aba, string, number][] = [["equipe", "Equipe com acesso", comAcesso.length], ["sem", "Sem acesso ao portal", semAcesso.length], ["adv", "Advogados", (advs || []).length]];

  return (
    <main className="pagina">
      <div>
        <TituloPagina etq="Pessoas" a="Fichas" b="da equipe." />
        <p className="sub">
          Um lugar só para quem entra no portal, os aniversários, a equipe e os advogados cadastrados. O que você muda aqui vai direto para a planilha:
          a ficha fica na aba Equipe e o acesso na aba Acessos (mantida em sincronia).
        </p>
      </div>

      {fichas && todas.length === 0 && (
        <Vazio>A ficha ainda não foi criada na planilha (aba Equipe). Enquanto isso, os acessos continuam em <Link href="/usuarios">Usuários</Link>.</Vazio>
      )}
      {!fichas && <Vazio tom="erro">Não foi possível ler a aba Equipe agora. Tente de novo em instantes.</Vazio>}

      <div className="pes-topo">
        <nav className="pes-abas" aria-label="Grupos">
          {abas.map(([k, r, n]) => (
            <Link key={k} href={`/pessoas?aba=${k}`} className={k === aba ? "ativa" : ""} aria-current={k === aba ? "page" : undefined}>
              {r} <span className="tn">{n}</span>
            </Link>
          ))}
        </nav>
        <form className="pes-busca" action="/pessoas">
          <input type="hidden" name="aba" value={aba} />
          <label className="sr-only" htmlFor="pes-q">Buscar</label>
          <input id="pes-q" name="q" className="ent" placeholder="Buscar por nome, e-mail ou setor" defaultValue={sp.q || ""} />
        </form>
      </div>

      {aba !== "adv" && (pendentes > 0 || avisos > 0) && (
        <p className="pes-aviso">
          {pendentes > 0 && <>{pendentes} {pendentes === 1 ? "pessoa espera" : "pessoas esperam"} a confirmação do aniversário. </>}
          {avisos > 0 && <>{avisos} {avisos === 1 ? "ficha tem" : "fichas têm"} observação para conferir (marcadas com “Conferir”).</>}
        </p>
      )}

      {aba !== "adv" && (
        <section className="painel pes-lista" aria-label={aba === "equipe" ? "Equipe com acesso" : "Sem acesso ao portal"}>
          <details className="pes-novo">
            <summary className="btn btn-principal">Incluir pessoa</summary>
            <FormFicha />
          </details>
          {lista.length === 0 && <Vazio>{q ? "Ninguém encontrado." : "Ninguém neste grupo."}</Vazio>}
          {lista.map((f) => {
            const fer = feriasDe(f, todas, ferias);
            return (
              <details key={f.id || f.linha} className="pes-item">
                <summary>
                  <span className="pes-nome"><b>{f.nome}</b><span className="muted">{[f.cargo, f.subsetor ? `${f.setor} · ${f.subsetor}` : f.setor].filter(Boolean).join(" · ")}</span></span>
                  <span className="pes-email">{f.email || <span className="muted">sem e-mail</span>}</span>
                  <span className="pes-aniv tn">{f.dia && f.mes ? `${String(f.dia).padStart(2, "0")}/${String(f.mes).padStart(2, "0")}` : "–"}</span>
                  <span className="pes-etq"><Parabens f={f} />{f.obs && <span className="etq-c vermelho" title={f.obs}>Conferir</span>}</span>
                </summary>
                <div className="pes-corpo">
                  {f.obs && <p className="pes-obs"><b>Observação:</b> {f.obs}</p>}
                  <p className="muted pes-fer">
                    {fer.length ? <>Férias: {fer.map((x) => `${ddmm(x.inicio)} a ${ddmm(x.fim)}`).join(" · ")}. As férias continuam sendo lançadas na aba Férias.</> : "Sem férias lançadas na aba Férias."}
                  </p>
                  <FormFicha f={view(f)} eu={f.email === meu} />
                  {f.email !== meu && <RemoverPessoa id={f.id} nome={f.nome} />}
                </div>
              </details>
            );
          })}
        </section>
      )}

      {aba === "adv" && (
        <section className="painel pes-lista" aria-label="Advogados cadastrados">
          <p className="sub pes-sub">Advogados cadastrados agendam despacho e indicam prioridades na área da advocacia (do dia 1º ao 9). Cadastre com o e-mail da conta Google que ele usa para entrar.</p>
          <details className="pes-novo" open={advLista.length === 0}>
            <summary className="btn btn-principal">Cadastrar advogado</summary>
            <FormAdvogado />
          </details>
          {!advs && <Vazio tom="erro">Não foi possível ler a aba Advogados agora.</Vazio>}
          {advs && advLista.length === 0 && <Vazio>{q ? "Ninguém encontrado." : "Nenhum advogado cadastrado."}</Vazio>}
          {advLista.map((a) => (
            <details key={a.email} className="pes-item">
              <summary>
                <span className="pes-nome"><b>{a.nome || a.email}</b><span className="muted">{a.incluido ? `Incluído em ${a.incluido}` : ""}</span></span>
                <span className="pes-email">{a.email}</span>
                <span className="pes-aniv tn">{a.oab ? `OAB ${a.oab}` : "–"}</span>
                <span className="pes-etq"><span className="etq-c verde">Pode agendar despacho</span></span>
              </summary>
              <div className="pes-corpo">
                <FormAdvogado a={a} />
                <RemoverAdvogado email={a.email} nome={a.nome || a.email} />
              </div>
            </details>
          ))}
        </section>
      )}
    </main>
  );
}
