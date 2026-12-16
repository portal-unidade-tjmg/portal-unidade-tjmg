import { auxiliaOJuiz, ehMeuNome, ehVisitante, perfil } from "./papel";
import { setoresDe } from "./pessoas";
import { getProvidencias } from "./providencias";
import { minhasMaximas } from "./maxima";

type Usuario = Parameters<typeof perfil>[0];

/** As de máxima urgência que a pessoa precisa ver (regra em lib/maxima), para o aviso em todas as páginas e para a janela do Início. */
export async function maximasDe(u: Usuario) {
  if (await ehVisitante(u)) return { itens: [], acompanha: false };
  const eu = await perfil(u);
  const acompanha = eu.magistrado || (await auxiliaOJuiz(u));
  const provs = (await getProvidencias()).filter((p) => p.limite);
  if (!provs.length) return { itens: [], acompanha };
  const meu = eu.magistrado ? await ehMeuNome(u, eu.nome) : (n: string) => n === eu.nome;
  const setores = eu.magistrado ? ["Juiz"] : await setoresDe(u.email);
  return { itens: minhasMaximas(provs, meu, setores, acompanha), acompanha };
}
