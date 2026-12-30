import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/user";
import { getAudienciasPreparo } from "@/lib/preparo";
import { dataD, ddmm, estadoMarco, estItem, FASES, INTIMACAO, MARCOS, type Marco } from "@/lib/preparo-tipos";
import { getDiligencias } from "@/lib/diligencias";
import { TIPOS } from "@/lib/dados";
import { hm, longDate, ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { Vazio } from "@/components/Vazio";
import { TituloPagina } from "@/components/TituloPagina";
import { Chip, type Situacao } from "@/components/Chips";

export const metadata: Metadata = { title: "Extrato da audiência" };

/**
 * Extrato da audiência (24/12/2026): tudo vem do Preparo das audiências (checklist, marcos e participantes)
 * e, quando existir, da aba Diligências. Sigilo: só o número do processo e o tipo do ato; as pessoas
 * aparecem pelo papel ("Testemunha 1", "Parte autora"), nunca pelo nome.
 */
const REGUA: { nome: string; marcos: number[] }[] = [
  { nome: "Designação", marcos: [45] },
  { nome: "Expedições e diligências", marcos: [35, 20, 10] },
  { nome: "Retorno das diligências", marcos: [5, 3] },
  { nome: "Conferência final", marcos: [15, 0] },
];

const digitos = (s: string) => s.replace(/\D/g, "");

export default async function ExtratoAudiencia({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const alvo = decodeURIComponent(id);
  const hoje = ymd();
  const [preparo, dils] = await Promise.all([seguro(getAudienciasPreparo()), seguro(getDiligencias())]);
  const x = preparo?.lista.find((a) => a.aud.id === alvo);
  if (!x) {
    return (
      <main className="pagina">
        <TituloPagina etq="Extrato" a="Audiência" b="não encontrada." />
        <Vazio>{preparo ? "Esta audiência não está entre as dos próximos 60 dias, ou já foi realizada." : "Não foi possível ler o preparo das audiências agora. Tente de novo em um minuto."}</Vazio>
        <p style={{ marginTop: 18 }}><Link className="btn" href="/pauta/preparo">Voltar ao preparo</Link></p>
      </main>
    );
  }
  const { aud, prep, dia } = x;
  const pronta = prep.situacao === "pronta";
  const sit: Situacao = pronta ? "pronta" : prep.situacao === "risco" ? "risco" : x.alerta ? "atencao" : "pendente";

  // Régua de cinco fases, calculada pelos marcos do preparo.
  const est = (m: Marco) => estadoMarco(prep.check, pronta, dia, hoje, m);
  const fases = REGUA.map((f) => {
    const ms = MARCOS.filter((m) => f.marcos.includes(m.d));
    const e = ms.map(est);
    const feita = e.every((v) => v === "feito" || v === "na");
    const atraso = e.some((v) => v === "atraso");
    const ultimo = Math.min(...f.marcos);
    return { nome: f.nome, data: ddmm(dataD(dia, ultimo)), feita, atraso };
  });
  fases.push({ nome: "Entrega", data: ddmm(dia), feita: pronta, atraso: false });
  const nFeitas = fases.filter((f) => f.feita).length;

  // Próxima providência de cada setor: o primeiro item em aberto da checklist, na ordem das fases.
  const abertos = FASES.filter((f) => f.id !== "dep").flatMap((f) => f.itens).filter((i) => estItem(prep.check, i.id) === "");
  const setores = ["Secretaria", "Gabinete"] as const;
  const prox = setores.map((s) => ({ setor: s, item: abertos.find((i) => i.setor === s) }));

  // Participantes pelo papel, numerados quando há mais de um do mesmo papel.
  const total: Record<string, number> = {};
  prep.participantes.forEach((p) => { total[p.papel] = (total[p.papel] || 0) + 1; });
  const visto: Record<string, number> = {};
  const pessoas = prep.participantes.map((p) => {
    visto[p.papel] = (visto[p.papel] || 0) + 1;
    return { quem: total[p.papel] > 1 ? `${p.papel} ${visto[p.papel]}` : p.papel, forma: p.forma, intimacao: p.intimacao };
  });
  const chipInt = (i: keyof typeof INTIMACAO): Situacao => (i === "intimado" || i === "dispensado" ? "feito" : i === "nao-localizado" ? "negativa" : i === "pendente" ? "atencao" : "pendente");

  const meusDils = aud.proc ? (dils || []).filter((d) => digitos(d.processo) === digitos(aud.proc || "")) : [];

  return (
    <main className="pagina">
      <TituloPagina etq="Extrato da audiência" a={TIPOS[aud.tipo]} b={`${longDate(dia)}, ${hm(aud.start)}.`} />
      <p className="aud-sub">{aud.proc ? <>Processo <span className="mono">{aud.proc}</span>. </> : "Sem número de processo na agenda. "}Só o número do processo e o tipo do ato; as pessoas aparecem pelo papel.</p>
      <p style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <Chip situacao={sit} />
        <span className="aud-txt">{prep.responsavel ? `Preparo com ${prep.responsavel.split(" ")[0]}` : "Ninguém assumiu o preparo ainda"} · fase {Math.min(nFeitas + 1, 5)} de 5</span>
      </p>

      <section className="aud-caixa" style={{ padding: "18px 20px", marginTop: 16 }} aria-label="Régua de cinco fases">
        <div className="aud-trilha" role="list">
          {fases.map((f) => (
            <div key={f.nome} role="listitem" style={{ flex: 1, minWidth: 0 }}>
              <div style={{ height: 6, borderRadius: 9, background: f.feita ? "#2C4156" : f.atraso ? "#7F99B2" : "rgba(152,161,170,.6)" }} />
              <b style={{ display: "block", marginTop: 8, fontSize: 15 }}>{f.nome}</b>
              <small style={{ color: "var(--slate)" }}>{f.feita ? "feita" : f.atraso ? `atrasada · até ${f.data}` : `até ${f.data}`}</small>
            </div>
          ))}
        </div>
      </section>

      <h2 className="aud-sec" style={{ marginTop: 24 }}>Próxima providência por setor</h2>
      <section className="aud-grade aud-g2">
        {prox.map(({ setor, item }) => (
          <div className="aud-cartao" key={setor}>
            <span className="aud-lb">{setor}</span>
            <span className="aud-txt" style={{ color: "var(--ink)", fontWeight: 600 }}>{item ? `${setor} - ${item.txt}` : "Nada em aberto antes da audiência."}</span>
            {item && <span className="aud-ln">Prazo {ddmm(dataD(dia, item.d))}{item.ref ? ` · ${item.ref}` : ""}</span>}
          </div>
        ))}
      </section>

      <h2 className="aud-sec" style={{ marginTop: 24 }}>Quem participa e intimações</h2>
      <section className="aud-caixa" style={{ padding: 6 }}>
        {pessoas.length ? (
          <div className="aud-rolagem"><table className="aud-tabela">
            <thead><tr><th>Para quem</th><th>Como participa</th><th>Intimação</th></tr></thead>
            <tbody>
              {pessoas.map((p, k) => (
                <tr key={k}><td>{p.quem}</td><td>{p.forma || "—"}</td><td><Chip situacao={chipInt(p.intimacao)} texto={INTIMACAO[p.intimacao]} /></td></tr>
              ))}
            </tbody>
          </table></div>
        ) : <div className="aud-linha"><small>Nenhum participante lançado no preparo desta audiência.</small></div>}
      </section>

      <h2 className="aud-sec" style={{ marginTop: 24 }}>Diligências e mandados</h2>
      <section className="aud-caixa" style={{ padding: 6 }}>
        {meusDils.length ? (
          <div className="aud-rolagem"><table className="aud-tabela">
            <thead><tr><th>Diligência</th><th>Para quem</th><th>Oficial</th><th>Expedida</th><th>Prazo</th><th>Situação</th><th>Devolvida</th></tr></thead>
            <tbody>
              {meusDils.map((d) => (
                <tr key={d.id}>
                  <td>{d.tipo}{d.numero ? ` (${d.numero})` : ""}</td><td>{d.paraQuem || "—"}</td><td>{d.oficial || "—"}</td><td>{d.expedida || "—"}</td><td>{d.prazo || "—"}</td>
                  <td><Chip situacao={/^cumpr/i.test(d.situacao) ? "feito" : /^negat/i.test(d.situacao) ? "negativa" : "pendente"} texto={d.situacao || "Pendente"} /></td><td>{d.devolvida || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <div className="aud-linha"><small>Nenhuma diligência lançada para este processo.</small></div>}
      </section>

      <p style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Link className="btn btn-principal" href="/pauta/preparo">Abrir o preparo</Link>
        <Link className="btn" href="/pauta">Voltar à pauta</Link>
      </p>
    </main>
  );
}
