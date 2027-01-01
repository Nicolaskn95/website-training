import { connection } from "next/server";
import { isValidCronAuth } from "@/lib/session";
import { getEnv } from "@/lib/env";
import { runMonitor } from "@/services/monitor";

export const maxDuration = 60;

async function handle(request: Request) {
  await connection();
  if (!isValidCronAuth(request.headers.get("authorization"))) {
    return Response.json({ error: "Não autorizado" }, { status: 401 });
  }

  try {
    const baseUrl = getEnv().APP_URL ?? new URL(request.url).origin;
    const resumo = await runMonitor("cron", { baseUrl });
    const algumProviderOk = resumo.regrasAtivas === 0 || resumo.providers.some((p) => p.ok);
    return Response.json(resumo, { status: algumProviderOk ? 200 : 502 });
  } catch (err) {
    console.error("[cron/monitor] falha", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Erro desconhecido" },
      { status: 500 },
    );
  }
}

export const POST = handle;
export const GET = handle;
