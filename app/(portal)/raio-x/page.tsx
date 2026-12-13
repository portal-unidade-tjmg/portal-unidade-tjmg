import type { Metadata } from "next";
import { requireUser } from "@/lib/user";
import { ymd } from "@/lib/datas";
import { seguro } from "@/lib/seguro";
import { nomesEquipe } from "@/lib/tarefas";
import { Vazio } from "@/components/Vazio";
import { EnviarRodada } from "@/components/RaioX";
import { PainelRaioX } from "@/components/PainelRaioX";
import { dataBr } from "@/lib/raiox-modelo";
import { PAINEL_HTML } from "@/lib/raiox-painel";
import { RAIOX_REDE } from "@/lib/raiox-rede";
import { ehAdmin, perfil } from "@/lib/papel";
import { atribuicoesDa, feitosDa, rodadaAtual, visaoDe } from "@/lib/raiox";
import { TituloPagina } from "@/components/TituloPagina";

export const metadata: Metadata = { title: "Raio-X da comarca" };
export const dynamic = "force-dynamic";

function dias(de: string, ate: string) {
  const a = Date.parse(de + "T00:00:00Z"), b = Date.parse(ate + "T00:00:00Z");
  return Math.round((b - a) / 86400000);
}

export default async function RaioXPagina() {
  const u = await requireUser();
  const [v, atual] = await Promise.all([visaoDe(u), rodadaAtual().catch(() => undefined)]);
  const hoje = ymd();
  if (!v) {
    return (
      <main className="pagina">
        <div><TituloPagina etq="Raio-X" a="Em que focar" b="para a saúde da comarca." /></div>
        <Vazio>O Raio-X é restrito aos juízes, ao assessor do juiz e à Chefe de Secretaria.</Vazio>
      </main>
    );
  }

  const cabeca = (
    <div>
      <TituloPagina etq="Raio-X" a="Em que focar" b="para a saúde da comarca." />
      <p className="sub">
        Em que a equipe deve focar: as frentes de trabalho da semana, de quem é cada uma e os processos que as compõem, a partir da conferência feita nos autos.
      </p>
    </div>
  );

  if (atual === undefined) {
    return <main className="pagina">{cabeca}<Vazio tom="erro">Não foi possível ler o raio-x agora. Tente de novo em alguns minutos.</Vazio></main>;
  }
  if (!atual) {
    return (
      <main className="pagina">
        {cabeca}
        <Vazio>Nenhuma rodada publicada ainda.{v.podeEnviar ? " Envie o arquivo da skill abaixo." : ""}</Vazio>
        {v.podeEnviar && <EnviarRodada rodadaNoAr={null} hoje={hoje} />}
      </main>
    );
  }

  const { rodada, modelo, texto } = atual;
  const [feitos, atrib, equipe, eu] = await Promise.all([
    seguro(feitosDa(rodada.id)), seguro(atribuicoesDa(rodada.id)),
    v.podeProvidencia ? seguro(nomesEquipe()) : Promise.resolve([]), perfil(u),
  ]);
  const validade = modelo.validoAte ? dias(hoje, modelo.validoAte) : null;
  const visao = v.podeEnviar ? (ehAdmin(u) ? "juiz" : "chefe") : v.podeProvidencia ? "juiz2" : "assessor";
  const ctx = { feitos: feitos || [], atrib: atrib || {}, equipe: equipe || [], visao, eu: eu.nome };
  const js = (x: unknown) => JSON.stringify(x).replace(/</g, "\\u003c");
  const srcDoc = PAINEL_HTML.replace("/*DADOS*/null", () => js(JSON.parse(texto))).replace("/*CTX*/null", () => js(ctx)).replace("</body>", () => RAIOX_REDE + "</body>");

  return (
    <main className="pagina rx">
      {cabeca}
      <div className="rx-meta">
        <span>Rodada de <b>{dataBr(modelo.dataCorte)}</b></span>
        <span className={`rx-val ${validade != null && validade > 1 ? "" : "rx-venc"}`}>
          {validade == null ? "validade não informada" : validade > 0 ? `válida até ${dataBr(modelo.validoAte)} (faltam ${validade} dias)` : validade === 0 ? `vence hoje (${dataBr(modelo.validoAte)})` : `vencida desde ${dataBr(modelo.validoAte)}: pedir nova rodada`}
        </span>
        <span className="muted">enviada por {rodada.enviadaPor || "—"} em {rodada.enviadaEm || "—"}</span>
        {v.podeEnviar && <EnviarRodada rodadaNoAr={modelo.dataCorte} hoje={hoje} />}
      </div>
      {modelo.aviso && <p className="rx-aviso"><b>Leia antes:</b> {modelo.aviso}</p>}

      <PainelRaioX srcDoc={srcDoc} rodada={rodada.id} />
    </main>
  );
}
