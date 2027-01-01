/** Remove acentos, converte para minúsculas e colapsa pontuação/espaços. */
export function normalize(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Verifica se `term` aparece em `normalizedText` respeitando bordas de palavra,
 * para que "ti" não case com "estatística". O texto já deve estar normalizado.
 * Termos com várias palavras casam como frase.
 */
export function containsTerm(normalizedText: string, term: string): boolean {
  const t = normalize(term);
  if (!t) return false;
  return ` ${normalizedText} `.includes(` ${t} `);
}

/** Divide uma lista digitada pelo usuário (vírgula, ponto e vírgula ou quebra de linha). */
export function splitList(input: string | null | undefined): string[] {
  if (!input) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(/[,;\n]/)) {
    const v = raw.trim();
    if (!v) continue;
    const key = normalize(v);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out;
}
