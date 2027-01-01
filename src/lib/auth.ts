import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

/** Verifica o cookie de sessão (usar em Server Components, Actions e Route Handlers). */
export async function isAuthenticated(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Sessão expirada. Faça login novamente.");
  }
}

export async function requireAuth(): Promise<void> {
  if (!(await isAuthenticated())) throw new UnauthorizedError();
}
