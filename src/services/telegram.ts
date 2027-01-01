import { getEnv } from "@/lib/env";

export interface TelegramConcurso {
  titulo: string;
  orgao: string;
  uf?: string | null;
  municipio?: string | null;
  salario?: string | null;
  vagas?: number | null;
  cargos?: string | null;
  banca?: string | null;
  prazoInscricao?: Date | null;
  url: string;
  fonte: string;
  status: string;
}

type InlineKeyboard = { inline_keyboard: { text: string; url: string }[][] };

const FONTE_LABEL: Record<string, string> = {
  "querido-diario": "Querido Diário",
  "pci-concursos": "PCI Concursos",
};

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const dateFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

export function formatConcursoMessage(c: TelegramConcurso, regras: string[] = []): string {
  const e = (s: string) => escapeHtml(s);
  const local = [c.municipio, c.uf].filter(Boolean).join(" / ");
  const remuneracao = [c.vagas ? `${c.vagas} vaga${c.vagas > 1 ? "s" : ""}` : null, c.salario]
    .filter(Boolean)
    .join(" · ");

  const linhas = [
    c.status === "previsto" ? "🔮 <b>Concurso previsto</b>" : "🔔 <b>Novo concurso</b>",
    "",
    `🏛 <b>${e(c.orgao)}</b>`,
    e(c.titulo.length > 400 ? `${c.titulo.slice(0, 400)}…` : c.titulo),
  ];
  if (local) linhas.push(`📍 ${e(local)}`);
  if (remuneracao) linhas.push(`💰 ${e(remuneracao)}`);
  if (c.cargos) linhas.push(`💼 ${e(c.cargos)}`);
  if (c.banca) linhas.push(`📝 Banca: ${e(c.banca)}`);
  if (c.prazoInscricao) linhas.push(`🗓 Inscrições até <b>${dateFmt.format(c.prazoInscricao)}</b>`);
  linhas.push(`🔎 ${e(FONTE_LABEL[c.fonte] ?? c.fonte)}`);
  if (regras.length) linhas.push(`🏷 ${e(regras.join(", "))}`);
  return linhas.join("\n");
}

export class TelegramError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Envia uma mensagem respeitando `retry_after` em caso de 429 (até 3 tentativas). */
export async function sendTelegramMessage(
  text: string,
  replyMarkup?: InlineKeyboard,
): Promise<void> {
  const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = getEnv();
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    throw new TelegramError("Telegram não configurado (TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID).");
  }
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  const body = JSON.stringify({
    chat_id: TELEGRAM_CHAT_ID,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });

  for (let tentativa = 1; ; tentativa++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (res.ok) return;

    const data = (await res.json().catch(() => ({}))) as {
      description?: string;
      parameters?: { retry_after?: number };
    };
    const retryAfter = data.parameters?.retry_after;
    if (res.status === 429 && retryAfter && retryAfter <= 30 && tentativa < 3) {
      await sleep(retryAfter * 1000);
      continue;
    }
    throw new TelegramError(data.description ?? `Telegram respondeu ${res.status}`, res.status);
  }
}

/**
 * Botão inline para o edital. O Telegram só aceita URLs http(s) públicas
 * (recusa localhost e IPs locais), então nesses casos o botão é omitido.
 */
export function editalButton(url: string, texto = "📄 Ver edital"): InlineKeyboard | undefined {
  try {
    const u = new URL(url);
    const local = /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|\[::1\])/.test(u.hostname);
    if (!/^https?:$/.test(u.protocol) || local || !u.hostname.includes(".")) return undefined;
    return { inline_keyboard: [[{ text: texto, url: u.toString() }]] };
  } catch {
    return undefined;
  }
}

export async function sendConcursoAlert(c: TelegramConcurso, regras: string[]): Promise<void> {
  await sendTelegramMessage(formatConcursoMessage(c, regras), editalButton(c.url));
}

/**
 * Intervalo entre mensagens (~1 msg/s por chat, limite do Telegram).
 * Em grupos o limite é 20 msg/min; nesse caso os 429 são tratados com `retry_after`.
 */
export const TELEGRAM_SEND_INTERVAL_MS = 1100;
export { sleep };
