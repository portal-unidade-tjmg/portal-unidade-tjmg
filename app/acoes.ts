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
