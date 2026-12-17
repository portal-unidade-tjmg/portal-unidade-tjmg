"use server";

export async function sair() {
  const { signOut } = await import("@/auth");
  await signOut({ redirectTo: "/entrar" });
}

export async function entrar() {
  const { signIn } = await import("@/auth");
  await signIn("google", { redirectTo: "/" });
}

/** Vindo do link de um e-mail: depois do Google, a pessoa chega à página do aviso. */
export async function entrarNaMesa() {
  const { signIn } = await import("@/auth");
  await signIn("google", { redirectTo: "/mesa" });
}

export async function entrarNasProvidencias() {
  const { signIn } = await import("@/auth");
  await signIn("google", { redirectTo: "/providencias" });
}

export async function entrarOAB() {
  const { signIn } = await import("@/auth");
  await signIn("google", { redirectTo: "/oab" });
}

export async function sairOAB() {
  const { signOut } = await import("@/auth");
  await signOut({ redirectTo: "/oab" });
}

export async function entrarNaInfancia() {
  const { signIn } = await import("@/auth");
  await signIn("google", { redirectTo: "/infancia" });
}

/** Agentes da Rede de proteção: o cadastro é conferido em /rede, não na lista da equipe. */
export async function entrarRede() {
  const { signIn } = await import("@/auth");
  await signIn("google", { redirectTo: "/rede" });
}

export async function sairRede() {
  const { signOut } = await import("@/auth");
  await signOut({ redirectTo: "/rede" });
}
