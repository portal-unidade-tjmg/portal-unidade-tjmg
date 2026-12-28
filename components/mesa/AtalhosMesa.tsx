import Link from "next/link";
import type { User } from "@/lib/user";
import { getRede, podeVerInfancia } from "@/lib/rede";
import { IconePessoa, IconeSeta } from "@/components/icones";

/** Comunicações da Rede: a Secretaria confere; o juiz e quem trabalha na mesa dele veem o que chegou ao gabinete. */
async function resumoRede(gabinete: boolean) {
  const l = await getRede();
  const novas = l.filter((c) => c.sit === "nova"), com = l.filter((c) => c.sit === "gabinete").length, al = novas.filter((c) => c.alerta).length;
  const txt = [gabinete && com && `${com} com o gabinete`, novas.length && `${novas.length} para conferir`].filter(Boolean).join(" · ");
  return { txt: txt || "Nada a conferir", alerta: al ? `${al} alerta${al > 1 ? "s" : ""}` : "", pede: gabinete ? com > 0 : novas.length > 0 };
}

/** Atalhos da Minha mesa, no desenho dos Sistemas do Início. Só aparece o que a pessoa pode abrir e a unidade ligou. */
export async function AtalhosMesa({ u, gabinete }: { u: User; gabinete: boolean }) {
  if (!(await podeVerInfancia(u).catch(() => false))) return null;
  const r = await resumoRede(gabinete).catch(() => ({ txt: "Comunicações da Rede", alerta: "", pede: false }));
  return (
    <nav className="sis-f sis-mesa" aria-label="Atalhos">
      <Link href="/infancia" className={r.pede ? "pede" : undefined}><IconePessoa size={26} /><span><b>Infância e Juventude</b><small>{r.txt}</small>{r.alerta && <small className="al">{r.alerta}</small>}</span><IconeSeta size={16} /></Link>
    </nav>
  );
}

/** Os mesmos atalhos, só com os dados: na Minha mesa em três faixas eles viram blocos-resumo ("Acompanhar"). */
export async function itensAtalhos(u: User, papel: { magistrado: boolean; chefia: boolean; mesaDoJuiz: boolean }) {
  if (!(await podeVerInfancia(u).catch(() => false))) return [];
  const rede = await resumoRede(papel.magistrado || papel.mesaDoJuiz).catch(() => ({ txt: "Comunicações da Rede", alerta: "", pede: false }));
  return [{ href: "/infancia", nome: "Infância e Juventude", ...rede }];
}
