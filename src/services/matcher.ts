import { containsTerm, normalize } from "@/lib/normalize";

export interface MatchableConcurso {
  titulo: string;
  orgao: string;
  uf?: string | null;
  municipio?: string | null;
  codigoIbge?: string | null;
  cargos?: string | null;
  escolaridade?: string | null;
  banca?: string | null;
  resumo?: string | null;
}

export interface MatchableRule {
  _id: { toString(): string };
  ufs: string[];
  codigosIbge: string[];
  municipios: { codigoIbge: string; nome: string; uf: string }[];
  includeKeywords: string[];
  excludeKeywords: string[];
}

/** Texto normalizado com todos os campos pesquisáveis do concurso. */
export function buildSearchText(c: MatchableConcurso): string {
  return normalize(
    [c.titulo, c.orgao, c.municipio, c.uf, c.cargos, c.escolaridade, c.banca, c.resumo]
      .filter(Boolean)
      .join(" "),
  );
}

function matchesLocation(c: MatchableConcurso, rule: MatchableRule): boolean {
  const hasUfs = rule.ufs.length > 0;
  const hasMunicipios = rule.codigosIbge.length > 0;
  if (!hasUfs && !hasMunicipios) return true;

  const uf = c.uf?.toUpperCase();
  if (hasUfs && uf && rule.ufs.includes(uf)) return true;

  if (hasMunicipios) {
    if (c.codigoIbge && rule.codigosIbge.includes(c.codigoIbge)) return true;
    // Fontes sem código IBGE (ex.: PCI): compara nome do município + UF.
    const nome = normalize(c.municipio);
    if (nome && uf) {
      return rule.municipios.some((m) => m.uf === uf && normalize(m.nome) === nome);
    }
  }
  return false;
}

export function matchesRule(
  c: MatchableConcurso,
  rule: MatchableRule,
  searchText = buildSearchText(c),
): boolean {
  if (!matchesLocation(c, rule)) return false;
  if (rule.excludeKeywords.some((k) => containsTerm(searchText, k))) return false;
  if (rule.includeKeywords.length === 0) return true;
  return rule.includeKeywords.some((k) => containsTerm(searchText, k));
}

/** Retorna os ids (string) das regras que casam com o concurso. */
export function matchRules(c: MatchableConcurso, rules: MatchableRule[]): string[] {
  const searchText = buildSearchText(c);
  return rules.filter((r) => matchesRule(c, r, searchText)).map((r) => r._id.toString());
}
