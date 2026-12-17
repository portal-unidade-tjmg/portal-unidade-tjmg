import type { Metadata } from "next";
import Link from "next/link";
import { getRede, sessaoRede } from "@/lib/rede";
import { seguro } from "@/lib/seguro";
import { TIPOS } from "@/lib/rede-tipos";
import { RedeFechada, RedeShell } from "@/components/RedeShell";
import { FormRede } from "./FormRede";

export const metadata: Metadata = { title: "Comunicar movimentação" };
export const dynamic = "force-dynamic";

export default async function Comunicar({ searchParams }: { searchParams: Promise<{ corrigir?: string | string[] }> }) {
  const [s, sp] = await Promise.all([sessaoRede(), searchParams]);
  if (!s.agente) return <RedeFechada s={s} />;
  const { orgao } = s.agente;
  const id = String(sp.corrigir || "");
  const c = id ? (await seguro(getRede()))?.find((x) => x.id === id && x.orgao === orgao && x.sit === "devolvida") : undefined;
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return (
    <RedeShell email={s.email} orgao={orgao}>
      <div className="cab-pg"><div>
        <Link href="/rede" className="oab-volta">← Infância e Juventude</Link>
        <h1>{c ? "Corrigir comunicação" : "Comunicar movimentação"}</h1>
        <p className="sub">Um aviso por peça juntada.</p>
      </div></div>
      <div className="oab-main">
        <FormRede tipos={TIPOS[orgao] || []} hoje={hoje} antes={c && { id: c.id, tipo: c.tipo, processo: c.processo, doc: c.doc, juntada: c.juntada }} />
        <aside className="oab-regras">
          <h2>Depois do aviso</h2>
          <ul>
            <li>A Secretaria abre os autos e confere o documento.</li>
            <li>Encaminha ao gabinete ou cumpre, conforme o caso.</li>
            <li>Você acompanha a situação na sua mesa.</li>
            <li>O aviso não substitui a juntada nem conta prazo.</li>
          </ul>
        </aside>
      </div>
    </RedeShell>
  );
}
