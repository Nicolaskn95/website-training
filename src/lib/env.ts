import { z } from "zod";

const envSchema = z.object({
  MONGODB_URI: z
    .string()
    .regex(/^mongodb(\+srv)?:\/\//, "deve começar com mongodb:// ou mongodb+srv://"),
  TELEGRAM_BOT_TOKEN: z.string().regex(/^\d+:[\w-]{20,}$/, "formato esperado: 123456:ABC..."),
  TELEGRAM_CHAT_ID: z.string().regex(/^-?\d+$|^@\w+$/, "id numérico ou @canal"),
  CRON_SECRET: z.string().min(32, "use pelo menos 32 caracteres"),
  APP_PASSWORD: z.string().min(8, "use pelo menos 8 caracteres"),
  SESSION_SECRET: z.string().min(32, "use pelo menos 32 caracteres"),
  APP_URL: z.url().optional(),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

/**
 * Lê e valida as variáveis de ambiente sob demanda (e não no import),
 * para que `next build` funcione mesmo sem `.env`.
 */
export function getEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse({
    MONGODB_URI: process.env.MONGODB_URI,
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID,
    CRON_SECRET: process.env.CRON_SECRET,
    APP_PASSWORD: process.env.APP_PASSWORD,
    SESSION_SECRET: process.env.SESSION_SECRET,
    APP_URL: process.env.APP_URL || undefined,
  });
  if (!parsed.success) {
    const detalhes = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Variáveis de ambiente inválidas:\n${detalhes}`);
  }
  cached = parsed.data;
  return cached;
}
