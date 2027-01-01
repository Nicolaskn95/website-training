import { describe, expect, it } from "vitest";
import { containsTerm, normalize, splitList } from "@/lib/normalize";
import { matchRules, type MatchableRule } from "@/services/matcher";

const rule = (over: Partial<MatchableRule> & { id: string }): MatchableRule => ({
  _id: over.id,
  ufs: [],
  codigosIbge: [],
  municipios: [],
  includeKeywords: [],
  excludeKeywords: [],
  ...over,
});

const concurso = {
  titulo: "Prefeitura de Campinas abre 100 vagas para Analista de Tecnologia da Informação",
  orgao: "Prefeitura de Campinas",
  uf: "SP",
  municipio: "Campinas",
  cargos: "Analista de TI, Estatístico",
};

describe("normalize / containsTerm", () => {
  it("remove acentos e pontuação", () => {
    expect(normalize("  Informação, São-Paulo! ")).toBe("informacao sao paulo");
  });

  it("respeita borda de palavra", () => {
    const t = normalize("Cargo de Estatístico");
    expect(containsTerm(t, "ti")).toBe(false);
    expect(containsTerm(normalize("Analista de TI"), "ti")).toBe(true);
  });

  it("casa frases inteiras sem acento", () => {
    expect(containsTerm(normalize("Tecnologia da Informação"), "tecnologia da informacao")).toBe(true);
  });

  it("splitList separa por vírgula/linha e remove duplicados", () => {
    expect(splitList("analista, Analista\n técnico;; ")).toEqual(["analista", "técnico"]);
  });
});

describe("matchRules", () => {
  it("regra sem local nem palavras casa com tudo", () => {
    expect(matchRules(concurso, [rule({ id: "r1" })])).toEqual(["r1"]);
  });

  it("filtra por UF", () => {
    expect(matchRules(concurso, [rule({ id: "sp", ufs: ["SP"] }), rule({ id: "rj", ufs: ["RJ"] })])).toEqual([
      "sp",
    ]);
  });

  it("casa município pelo código IBGE", () => {
    const r = rule({ id: "ibge", codigosIbge: ["3509502"] });
    expect(matchRules({ ...concurso, municipio: undefined, codigoIbge: "3509502" }, [r])).toEqual(["ibge"]);
  });

  it("casa município pelo nome + UF quando a fonte não tem código IBGE", () => {
    const r = rule({
      id: "nome",
      codigosIbge: ["3509502"],
      municipios: [{ codigoIbge: "3509502", nome: "Campinas", uf: "SP" }],
    });
    expect(matchRules(concurso, [r])).toEqual(["nome"]);
    expect(matchRules({ ...concurso, uf: "GO" }, [r])).toEqual([]);
  });

  it("UF ou município: basta um dos dois", () => {
    const r = rule({
      id: "misto",
      ufs: ["RJ"],
      codigosIbge: ["3509502"],
      municipios: [{ codigoIbge: "3509502", nome: "Campinas", uf: "SP" }],
    });
    expect(matchRules(concurso, [r])).toEqual(["misto"]);
  });

  it("exige ao menos uma palavra de inclusão", () => {
    expect(matchRules(concurso, [rule({ id: "a", includeKeywords: ["médico", "analista"] })])).toEqual(["a"]);
    expect(matchRules(concurso, [rule({ id: "b", includeKeywords: ["médico"] })])).toEqual([]);
  });

  it("exclusão tem prioridade", () => {
    const r = rule({ id: "x", includeKeywords: ["analista"], excludeKeywords: ["estatístico"] });
    expect(matchRules(concurso, [r])).toEqual([]);
  });
});
