import { connection } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { isValidCronAuth } from "@/lib/session";
import { sendTestMessage } from "@/services/telegram-test";

export async function POST(request: Request) {
  await connection();
  const autorizado =
    isValidCronAuth(request.headers.get("authorization")) || (await isAuthenticated());
  if (!autorizado) {
    return Response.json({ ok: false, error: "Não autorizado" }, { status: 401 });
  }

  const resultado = await sendTestMessage(new URL(request.url).origin);
  return Response.json(resultado, { status: resultado.ok ? 200 : 502 });
}
