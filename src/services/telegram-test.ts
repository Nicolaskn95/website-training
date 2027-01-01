import { getEnv, isTelegramConfigured } from "@/lib/env";
import { editalButton, sendTelegramMessage } from "@/services/telegram";

export async function sendTestMessage(
  origin: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isTelegramConfigured()) {
    return {
      ok: false,
      error: "Telegram não configurado. Defina TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID para receber alertas.",
    };
  }
  try {
    const url = getEnv().APP_URL ?? origin;
    const quando = new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "America/Sao_Paulo",
    }).format(new Date());
    await sendTelegramMessage(
      `✅ <b>Monitor de Concursos</b>\nCredenciais do Telegram funcionando (${quando}).`,
      editalButton(url, "📋 Abrir painel"),
    );
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
