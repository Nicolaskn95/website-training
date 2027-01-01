import { describe, expect, it } from "vitest";
import { envSchema } from "@/lib/env";

const base = {
  MONGODB_URI: "mongodb://localhost:27017/concursos",
  CRON_SECRET: "x".repeat(32),
  APP_PASSWORD: "senha-forte",
  SESSION_SECRET: "y".repeat(32),
};

describe("envSchema", () => {
  it("aceita configuração sem Telegram", () => {
    expect(envSchema.safeParse(base).success).toBe(true);
  });

  it("aceita Telegram completo", () => {
    const r = envSchema.safeParse({
      ...base,
      TELEGRAM_BOT_TOKEN: "123456:AAAAAAAAAAAAAAAAAAAAAAAAA",
      TELEGRAM_CHAT_ID: "-1001234567890",
    });
    expect(r.success).toBe(true);
  });

  it("recusa só uma das variáveis do Telegram", () => {
    expect(envSchema.safeParse({ ...base, TELEGRAM_BOT_TOKEN: "123456:AAAAAAAAAAAAAAAAAAAAAAAAA" }).success).toBe(
      false,
    );
  });
});
