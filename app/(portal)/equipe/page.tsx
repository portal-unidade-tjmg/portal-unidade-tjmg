import { requireUser } from "@/lib/user";
import type { Metadata } from "next";
import { getEquipe, type Pessoa } from "@/lib/equipe";
import { AbasPaisagem, type AbaPaisagem } from "@/components/AbasPaisagem";
import { CabPagina } from "@/components/CabPagina";
import { getUnidade } from "@/lib/unidade";

export const metadata: Metadata = { title: "Equipe" };

const iniciais = (n: string) => n.split(/\s+/).filter((p) => p.length > 2).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || n[0];
const TOM: Record<string, string> = { Gabinete: "verde", Secretaria: "azul", Contadoria: "ouro", CEJUSC: "terra", Apoio: "roxo" };

function Cartao({ p, grande }: { p: Pessoa; grande?: boolean }) {
  const contato = p.ramal || p.whatsapp;
  const temDet = p.atribuicoes.length > 0 || contato || p.ausencia;
  const cab = (
    <>
      {p.foto ? <img className="org-foto" src={p.foto} alt="" /> : <span className="org-foto org-ini" aria-hidden="true">{iniciais(p.nome)}</span>}
      <span className="org-nome"><b>{p.nome}</b><span>{p.cargo}</span></span>
      {p.vinculo && !grande && <span className="org-vinc">{p.vinculo.replace(/\(.*\)/, "")}</span>}
    </>
  );
  if (!temDet) return <div className={`org-p${grande ? " org-p-g" : ""}`}><div className="org-cab">{cab}</div></div>;
  return (
    <details className={`org-p${grande ? " org-p-g" : ""}`}>
      <summary className="org-cab">{cab}</summary>
      <div className="org-det">
        {p.atribuicoes.length > 0 && <ul className="org-fr">{p.atribuicoes.map((a) => <li key={a}>{a}</li>)}</ul>}
        {p.ausencia && <p className="org-cont"><span><b>Na ausência:</b> {p.ausencia}</span></p>}
        {contato && (
          <p className="org-cont">
            {p.ramal && <span>Ramal {p.ramal}</span>}
            {p.whatsapp && <a href={`https://wa.me/55${p.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">WhatsApp</a>}
          </p>
        )}
      </div>
    </details>
  );
}

export default async function Equipe() {
  await requireUser();
  const [{ juiz, setores, total, exemplo }, u] = await Promise.all([getEquipe(), getUnidade()]);
  const abas: AbaPaisagem[] = setores.map((s) => ({
    id: s.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\W+/g, "-"), titulo: s.nome, n: s.total,
    resumo: s.coord.length ? `Coordenação: ${s.coord.map((p) => p.nome).join(", ")}` : [...new Set(s.grupos.flatMap((g) => g.pessoas).map((p) => p.nome.split(" ")[0]))].slice(0, 4).join(", "),
    conteudo: (
      <div className={`ap-c tom-${TOM[s.nome] || "roxo"}`}>
        {s.coord.length > 0 && <div className="eq-grade">{s.coord.map((p) => <Cartao key={p.nome} p={p} />)}</div>}
        {s.grupos.map((g) => (
          <div key={g.nome || "-"}>
            {g.nome && <h3 className="eq-grupo">{g.nome}</h3>}
            <div className="eq-grade">{g.pessoas.map((p) => <Cartao key={p.nome + p.subsetor} p={p} />)}</div>
          </div>
        ))}
      </div>
    ),
  }));
  return (
    <main className="pagina">
      <CabPagina titulo="Equipe" sub={`Quem é quem na ${u.nomeCurto}: ${total} pessoas em ${setores.length} setores.${juiz ? ` Juiz: ${juiz.nome}.` : ""} Toque em uma pessoa para ver o que ela faz.`} />
      {exemplo && <p className="org-aviso">Composição a partir de 07/01/2027. A página passa a ler a aba <b>Equipe</b> da planilha assim que ela for preenchida.</p>}
      <AbasPaisagem abas={abas} rotulo="Setores" />
    </main>
  );
}
