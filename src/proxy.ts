import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

/**
 * Checagem otimista de sessão: redireciona para /login sem cookie válido.
 * As Server Actions e rotas também validam a sessão por conta própria.
 */
export function proxy(request: NextRequest) {
  const ok = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (ok) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  const login = new URL("/login", request.url);
  const destino = request.nextUrl.pathname + request.nextUrl.search;
  if (destino !== "/") login.searchParams.set("next", destino);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    // Tudo, exceto login, cron (autenticado por Bearer), test-telegram (aceita Bearer)
    // e arquivos estáticos.
    "/((?!login|api/cron|api/test-telegram|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico|webp)$).*)",
  ],
};
