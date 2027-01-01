"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken, safeEqual } from "@/lib/session";
import type { ActionState } from "./types";

function destinoSeguro(next: FormDataEntryValue | null): string {
  const v = typeof next === "string" ? next : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/";
}

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const senha = formData.get("senha");
  if (typeof senha !== "string" || !senha) {
    return { ok: false, errors: { senha: ["Informe a senha."] } };
  }

  let esperado: string;
  try {
    esperado = getEnv().APP_PASSWORD;
  } catch (err) {
    console.error(err);
    return { ok: false, message: "Servidor sem configuração válida. Verifique as variáveis de ambiente." };
  }

  if (!safeEqual(senha, esperado)) {
    // Atraso fixo para encarecer tentativas de força bruta.
    await new Promise((r) => setTimeout(r, 800));
    return { ok: false, errors: { senha: ["Senha incorreta."] } };
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  redirect(destinoSeguro(formData.get("next")));
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}
