"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { runMonitor, type MonitorSummary } from "@/services/monitor";

export async function runMonitorNow(): Promise<
  { ok: true; resumo: MonitorSummary } | { ok: false; message: string }
> {
  try {
    await requireAuth();
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const proto = h.get("x-forwarded-proto") ?? "https";
    const baseUrl = getEnv().APP_URL ?? (host ? `${proto}://${host}` : undefined);
    const resumo = await runMonitor("manual", { baseUrl });
    revalidatePath("/");
    return { ok: true, resumo };
  } catch (err) {
    if (err instanceof UnauthorizedError) return { ok: false, message: err.message };
    console.error("[monitor manual]", err);
    return { ok: false, message: err instanceof Error ? err.message : "Falha na coleta." };
  }
}
