import { describe, expect, it } from "vitest";
import { canonicalHash, normalizeUrl } from "@/lib/hash";

describe("canonicalHash", () => {
  it("independe da ordem das chaves", () => {
    expect(canonicalHash({ a: 1, b: "x" })).toBe(canonicalHash({ b: "x", a: 1 }));
  });

  it("normaliza acentos, caixa e espaços", () => {
    expect(canonicalHash({ orgao: "Prefeitura de  São Paulo" })).toBe(
      canonicalHash({ orgao: "prefeitura de sao paulo" }),
    );
  });

  it("ignora campos undefined e diferencia valores distintos", () => {
    expect(canonicalHash({ a: 1, b: undefined })).toBe(canonicalHash({ a: 1 }));
    expect(canonicalHash({ a: 1 })).not.toBe(canonicalHash({ a: 2 }));
  });

  it("gera SHA-256 hexadecimal", () => {
    expect(canonicalHash({ x: "y" })).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("normalizeUrl", () => {
  it("remove www, fragmento, utm e barra final", () => {
    expect(normalizeUrl("https://www.site.com.br/noticia/?utm_source=x#topo")).toBe(
      normalizeUrl("https://site.com.br/noticia"),
    );
  });
});
