import { createHash } from "node:crypto";
import { normalize } from "@/lib/normalize";

type Canonical = string | number | boolean | null | Canonical[] | { [k: string]: Canonical };

function canonicalize(value: unknown): Canonical {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return normalize(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canonicalize);
  if (typeof value === "object") {
    const out: { [k: string]: Canonical } = {};
    for (const key of Object.keys(value).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v === undefined) continue;
      out[key] = canonicalize(v);
    }
    return out;
  }
  return String(value);
}

/**
 * SHA-256 de uma representação canônica do objeto: chaves ordenadas,
 * strings normalizadas (sem acento, minúsculas, espaços colapsados).
 * Objetos equivalentes geram sempre o mesmo hash.
 */
export function canonicalHash(obj: Record<string, unknown>): string {
  return createHash("sha256").update(JSON.stringify(canonicalize(obj))).digest("hex");
}

/** Remove query string de rastreamento, fragmento e barra final para comparar URLs. */
export function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) {
      if (/^utm_|^fbclid$|^gclid$/i.test(k)) u.searchParams.delete(k);
    }
    u.hostname = u.hostname.replace(/^www\./, "");
    return u.toString().replace(/\/$/, "");
  } catch {
    return raw.trim();
  }
}
