import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { COMARCA_DAQUI, PLANTAO_NOME, PLANTAO_URL, acessoPlantao, equipeNaEscala, getListasPlantao, aguardaDevolucao, emAberto, mesmaPessoa, paraAssinar, type Expediente } from "@/lib/plantao-expedientes";
import { TituloPagina } from "@/components/TituloPagina";
import { Vazio } from "@/components/Vazio";
import { Chip, type Situacao } from "@/components/Chips";
import Caixa from "@/components/Caixa";
import { assinado, atualizar, escala } from "./acao";

export const metadata: Metadata = { title: "Plantão" };
export const dynamic = "force-dynamic";

const COMARCA = COMARCA_DAQUI;
const GID = "318470208"; // aba Expedientes

const chipDe = (e: Expediente): { s: Situacao; t: string } =>
  !e.situacao ? { s: "atencao", t: "Sem situação" }
    : /^finalizad/i.test(e.situacao) ? { s: "feito", t: "Finalizado" }
      : paraAssinar(e) ? { s: "atencao", t: "Para assinatura" }
        : /^aguardando resposta/i.test(e.situacao) ? { s: "pendente", t: "Aguardando resposta" }
          : aguardaDevolucao(e) ? { s: "pendente", t: "Aguarda devolução à origem" }
            : /^em andamento/i.test(e.situacao) ? { s: "pronta", t: "Em andamento" }
              : { s: "pendente", t: e.situacao };

type Visao = "minhas" | "assinar" | "comarca" | "abertas" | "passagem" | "finalizados" | "planilha";

/**
 * Plantão da microrregião : espelho da planilha do plantão. A equipe da unidade também lança e atualiza
 * por aqui (grava na planilha, pelo Apps Script); as outras comarcas seguem direto na planilha. Só entra quem é o juiz
 * titular ou está na escala/planilha.
 */
export default async function Plantao({ searchParams }: { searchParams: Promise<{ v?: string; c?: string; s?: string; ok?: string; erro?: string; feito?: string }> }) {
  const u = await requireUser();
  const [a, sp] = await Promise.all([acessoPlantao(u), searchParams]);
  if (!a.ve) {
    return (
      <main className="pagina">
        <TituloPagina etq="Plantão" a="Plantão" b="da microrregião." />
        <Vazio>Esta página é de quem está na escala do plantão. Se você foi escalado e não vê os expedientes, confira com a chefia se o seu nome está na planilha.</Vazio>
      </main>
    );
  }
  const cab = (
    <>
      <TituloPagina etq="Plantão" a="Plantão" b="da microrregião." />
      <p className="aud-sub">{PLANTAO_NOME}. A planilha continua sendo o lugar de todas as comarcas; o que a equipe de {COMARCA_DAQUI} lança ou atualiza aqui é gravado nela.</p>
      <nav className="nv-acoes" aria-label="Planilha do plantão">
        {a.naEscala && <Link className="principal" href="/plantao/novo">Novo expediente</Link>}
        {a.gestor && !a.facil && <Link href="/plantao/escala">Escala do plantão</Link>}
        <Link href="/plantao?v=planilha#espelho">Ver a planilha aqui</Link>
        <a href={`${PLANTAO_URL}#gid=${GID}`} target="_blank" rel="noopener noreferrer">Abrir no Google Planilhas</a>
        <Link href="/plantao?v=passagem">Passagem do plantão</Link>
      </nav>
    </>
  );
  // Chefia de secretaria: cadastro de servidor em destaque, na própria tela.
  const foraDaEscala = a.facil ? (await equipeNaEscala().catch(() => ({ pessoas: [], lida: false }))).pessoas.filter((x) => !x.dentro) : [];
  const facil = a.facil && (
    <details className="pl-facil">
      <summary><span className="pl-dest">＋ Cadastrar servidor no plantão</span></summary>
      <form action={escala}>
        <input type="hidden" name="op" value="incluir" /><input type="hidden" name="volta" value="plantao" />
        <label className="pl-campo"><span>Quem entra na escala</span>
          <select name="nome" required defaultValue="">
            <option value="" disabled>Escolha na equipe</option>
            {foraDaEscala.map((x) => <option key={x.nome} value={x.nome}>{x.nome}{x.cargo ? ` · ${x.cargo}` : ""}</option>)}
          </select>
        </label>
        <button type="submit" className="btn btn-principal">Incluir no plantão</button>
        <Link href="/plantao/escala" className="btn btn-linha">Ver a escala inteira</Link>
        <small>A pessoa passa a ver o Plantão no Portal e entra na lista &quot;Servidor designado&quot; da planilha.</small>
      </form>
    </details>
  );
  if (!a.lista) {
    return (
      <main className="pagina">
        {cab}
        <Vazio tom="erro">Não foi possível ler a planilha do plantão agora. Se o aviso continuar, a planilha precisa ser compartilhada, como leitor, com a conta do Portal.</Vazio>
      </main>
    );
  }
  const lista = a.lista;
  const listas = await getListasPlantao();
  const situacoes = listas?.situacao || [];
  const abertas = lista.filter(emAberto);
  const daqui = abertas.filter((e) => e.comarca === COMARCA);
  const incompletos = lista.filter((e) => e.incompleto);
  const finalizados = lista.filter((e) => !emAberto(e));
  const assinar = a.juiz ? a.meu.assinar : [];
  const padrao: Visao = assinar.length ? "assinar" : a.meu.minhas.length ? "minhas" : "comarca";
  const v = (["minhas", "assinar", "comarca", "abertas", "passagem", "finalizados", "planilha"].includes(sp.v || "") ? sp.v : padrao) as Visao;

  const comarcas = [...new Set(abertas.map((e) => e.comarca).filter(Boolean))].sort((x, y) => x.localeCompare(y, "pt-BR"));
  const setores = [...new Set(abertas.map((e) => e.setor).filter(Boolean))].sort((x, y) => x.localeCompare(y, "pt-BR"));
  const fc = comarcas.includes(sp.c || "") ? sp.c! : "", fs = setores.includes(sp.s || "") ? sp.s! : "";

  const meu = (e: Expediente) => a.nomes.some((n) => mesmaPessoa(e.servidor, n) || mesmaPessoa(e.magistrado, n));
  const Linha = ({ e }: { e: Expediente }) => {
    const c = chipDe(e);
    return (
      <div className="aud-linha pl-exp">
        <div>
          <b>{e.processo} · {e.urgencia || "tipo não informado"}</b>
          <small>{[e.comarca, e.setor, e.servidor || "sem servidor designado", e.magistrado, e.entrada && `entrada em ${e.entrada}`, e.sistema].filter(Boolean).join(" · ")}</small>
          {e.obs && meu(e) && <small className="pl-obs">{e.obs}</small>}
          {e.incompleto && <small className="pl-falta">Cadastro incompleto na planilha</small>}
        </div>
        <div className="pl-lado">
          <Chip situacao={c.s} texto={c.t} />
          <a href={`${PLANTAO_URL}#gid=${GID}&range=A${e.linha}`} target="_blank" rel="noopener noreferrer">Abrir na planilha</a>
        </div>
        {a.juiz && assinar.includes(e) && (
          <form action={assinado} className="pl-assinei">
            <input type="hidden" name="linha" value={e.linha} /><input type="hidden" name="processo" value={e.processo} />
            <button type="submit" name="para" value="andamento" className="pl-dest">✓ Assinei</button>
            <button type="submit" name="para" value="finalizado" className="btn btn-linha pl-bt">Assinei e finalizou</button>
            <small>&quot;Assinei&quot; devolve à equipe para cumprir (Em andamento). Os dois gravam na planilha.</small>
          </form>
        )}
        {e.comarca === COMARCA && a.naEscala && situacoes.length > 0 && (
          <details className="pl-atualizar">
            <summary>Atualizar situação</summary>
            <form action={atualizar}>
              <input type="hidden" name="linha" value={e.linha} /><input type="hidden" name="processo" value={e.processo} /><input type="hidden" name="v" value={v} />
              <label><span>Situação</span>
                <select name="situacao" defaultValue={situacoes.includes(e.situacao) ? e.situacao : ""} required>
                  <option value="" disabled>Escolha</option>
                  {situacoes.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              {meu(e) && <label className="pl-at-obs"><span>Observação da equipe</span><input name="obs" defaultValue={e.obs} maxLength={500} placeholder="O que falta fazer" /></label>}
              <button type="submit" className="btn btn-principal">Gravar na planilha</button>
            </form>
          </details>
        )}
        {sp.ok === String(e.linha) && <small className="pl-gravado" role="status">Gravado na planilha.</small>}
      </div>
    );
  };
  const Lista = ({ l, nada }: { l: Expediente[]; nada: string }) =>
    l.length ? <>{l.map((e) => <Linha key={e.linha} e={e} />)}</> : <div className="aud-linha"><small>{nada}</small></div>;

  const resumo: { v: Visao; l: string; n: number; t: string; urg?: boolean; so?: boolean }[] = [
    { v: "assinar", l: "Para a sua assinatura", n: assinar.length, t: assinar.length === 1 ? "minuta encaminhada a você" : assinar.length ? "minutas encaminhadas a você" : "nada aguardando", urg: assinar.length > 0, so: a.juiz },
    { v: "minhas", l: "Minhas pendências", n: a.meu.minhas.length, t: a.meu.minhas.length ? "em aberto com você" : "nada com você", so: a.naEscala && !a.juiz },
    { v: "comarca", l: COMARCA, n: daqui.length, t: "em aberto, de todos os setores" },
    { v: "abertas", l: "Todas as pendências", n: abertas.length, t: "da microrregião" },
    { v: "passagem", l: "Passagem do plantão", n: incompletos.length, t: incompletos.length === 1 ? "cadastro incompleto para conferir" : "cadastros incompletos para conferir", urg: incompletos.length > 0 },
    { v: "finalizados", l: "Finalizados", n: finalizados.length, t: "saíram das pendências" },
    { v: "planilha", l: "Planilha inteira", n: lista.length, t: "linhas, na ordem e com as colunas da planilha" },
  ];
  const visiveis = resumo.filter((r) => r.so !== false);

  const filtradas = abertas.filter((e) => (!fc || e.comarca === fc) && (!fs || e.setor === fs));
  const url = (c: string, s: string) => `/plantao?v=abertas${c ? `&c=${encodeURIComponent(c)}` : ""}${s ? `&s=${encodeURIComponent(s)}` : ""}`;

  return (
    <main className="pagina">
      {cab}
      {facil}
      {sp.feito && <p className="pl-feito-msg" role="status">{sp.feito.slice(0, 200)}</p>}
      {!a.naEscala && <p className="pl-pe" style={{ margin: "0 0 12px" }}>Você não está na escala: vê as consultas e cuida da escala, mas não lança nem atualiza expediente.</p>}
      {sp.erro && <p className="pl-erro" role="alert">{sp.erro.slice(0, 300)}</p>}
      <ul className="nv-linhas pl-resumo" aria-label="Consultas">
        {visiveis.map((r) => (
          <li key={r.v} className={r.urg ? "nv-ln-urg" : undefined}>
            <Link href={`/plantao?v=${r.v}`} aria-current={v === r.v ? "true" : undefined}>
              <span className="lb">{r.l}</span>
              <span className="oq"><b>{r.n}</b> {r.t}</span>
              <span className="ln">{v === r.v ? "Aberta" : "Ver →"}</span>
            </Link>
          </li>
        ))}
      </ul>

      {v === "abertas" && (
        <>
          <nav className="nv-filtros" aria-label="Comarca ou unidade">
            <Link href={url("", fs)} aria-current={!fc ? "true" : undefined}>Todas as comarcas</Link>
            {comarcas.map((c) => <Link key={c} href={url(c, fs)} aria-current={fc === c ? "true" : undefined}>{c}</Link>)}
          </nav>
          <nav className="nv-filtros" aria-label="Setor">
            <Link href={url(fc, "")} aria-current={!fs ? "true" : undefined}>Todos os setores</Link>
            {setores.map((s) => <Link key={s} href={url(fc, s)} aria-current={fs === s ? "true" : undefined}>{s}</Link>)}
          </nav>
        </>
      )}

      {v === "passagem" ? (
        <div className="cx-pilha">
          <Caixa id="pl-incompletos" memoria="plantao:incompletos" titulo="Cadastros incompletos" urgente={incompletos.length > 0} resumo={`${incompletos.length} · complete na planilha os campos em coral`} altura={340}>
            <Lista l={incompletos} nada="Nenhum cadastro incompleto." />
          </Caixa>
          <Caixa id="pl-resposta" memoria="plantao:resposta" titulo="Aguardando resposta ou devolução" resumo={`${abertas.filter((e) => /^aguardando/i.test(e.situacao)).length} · confira nos sistemas antes de sair`} altura={340}>
            <Lista l={abertas.filter((e) => /^aguardando/i.test(e.situacao))} nada="Nada aguardando resposta ou devolução." />
          </Caixa>
          <Caixa id="pl-demais" memoria="plantao:demais" titulo="Demais pendências" resumo={`${abertas.filter((e) => !/^aguardando/i.test(e.situacao)).length} · ficam para a próxima equipe`} altura={340}>
            <Lista l={abertas.filter((e) => !/^aguardando/i.test(e.situacao))} nada="Nenhuma outra pendência." />
          </Caixa>
          <p className="pl-pe">Antes de sair: atualize a situação de cada expediente, anote o próximo passo na observação e comunique as urgências diretamente ao plantonista.</p>
        </div>
      ) : v === "planilha" ? (
        <section className="pl-espelho" id="espelho" aria-label="Espelho da planilha">
          <div className="pl-esp-rolo" tabIndex={0}>
            <table>
              <caption>Espelho da aba Expedientes · {lista.length} {lista.length === 1 ? "linha" : "linhas"} · {abertas.length} em aberto. Para alterar, use &quot;Atualizar situação&quot; nas consultas acima.</caption>
              <thead><tr>{["Entrada", "Processo", "Tipo de urgência", "Comarca", "Magistrado", "Setor", "Servidor designado", "Situação", "Observação", "Sistema"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>
                {lista.map((e) => {
                  const c = chipDe(e);
                  return (
                    <tr key={e.linha} className={`${e.comarca === COMARCA ? "pl-daqui" : ""}${emAberto(e) ? "" : " pl-fim"}`}>
                      <td>{e.entrada}</td>
                      <th scope="row"><a href={`${PLANTAO_URL}#gid=${GID}&range=A${e.linha}`} target="_blank" rel="noopener noreferrer" title="Abrir esta linha no Google Planilhas">{e.processo || "—"}</a></th>
                      <td>{e.urgencia || <i className="pl-vz">falta</i>}</td>
                      <td>{e.comarca || <i className="pl-vz">falta</i>}</td>
                      <td>{e.magistrado || <i className="pl-vz">falta</i>}</td>
                      <td>{e.setor || <i className="pl-vz">falta</i>}</td>
                      <td>{e.servidor || "—"}</td>
                      <td><Chip situacao={c.s} texto={c.t} /></td>
                      <td className="pl-esp-obs">{e.obs ? (meu(e) ? e.obs : <span title="Só o designado e o magistrado do expediente leem">reservada</span>) : ""}</td>
                      <td>{e.sistema}</td>
                    </tr>
                  );
                })}
                {!lista.length && <tr><td colSpan={10}>Nenhum expediente lançado.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="aud-caixa pl-lista" aria-label="Expedientes">
          {v === "assinar" && <Lista l={assinar} nada="Nada aguardando a sua assinatura." />}
          {v === "minhas" && <Lista l={a.meu.minhas} nada="Nenhum expediente em aberto com você." />}
          {v === "comarca" && <Lista l={daqui} nada={`Nenhum expediente em aberto de ${COMARCA}.`} />}
          {v === "abertas" && <Lista l={filtradas} nada="Nenhum expediente em aberto com este filtro." />}
          {v === "finalizados" && <Lista l={finalizados} nada="Nenhum expediente finalizado." />}
        </section>
      )}
      <p className="pl-pe">Aparecem só o número do processo, o tipo de urgência e a situação. A observação da equipe só é mostrada a quem é o designado ou o magistrado do expediente.</p>
    </main>
  );
}
