import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  extractMunicipio,
  paginasParaRegras,
  parsePciPage,
  parsePrazo,
} from "@/services/providers/pci-concursos";

const html = readFileSync(new URL("./fixtures/pci-sudeste.html", import.meta.url), "utf8");

describe("parsePciPage", () => {
  const itens = parsePciPage(html);

  it("extrai todos os itens das seções de UF", () => {
    expect(itens).toHaveLength(8);
    expect(itens.filter((i) => i.uf === "SP")).toHaveLength(4);
    expect(itens.filter((i) => i.uf === "MG")).toHaveLength(4);
  });

  it("preenche órgão, título, vagas, salário, cargos, escolaridade e prazo", () => {
    const coren = itens[0];
    expect(coren).toMatchObject({
      orgao: "Coren - Conselho Regional de Enfermagem de São Paulo",
      titulo: "Coren - SP abre concurso com 76 vagas e salários de até R$ 10.692,00",
      uf: "SP",
      vagas: 76,
      salario: "até R$ 10.692,00",
      cargos: "Vários Cargos",
      escolaridade: "Médio / Superior",
      fonte: "pci-concursos",
      status: "aberto",
    });
    expect(coren.url).toMatch(/^https:\/\/www\.pciconcursos\.com\.br\/noticias\//);
    expect(coren.prazoInscricao?.toISOString()).toBe("2027-01-12T02:59:59.000Z");
    expect(coren.hashId).toMatch(/^[a-f0-9]{64}$/);
  });

  it("extrai município de prefeituras", () => {
    expect(itens.find((i) => i.orgao === "Prefeitura de Campinas")?.municipio).toBe("Campinas");
    expect(itens.find((i) => i.orgao.includes("Itu"))?.municipio).toBe("Itu");
  });

  it("gera hashes únicos e estáveis", () => {
    expect(new Set(itens.map((i) => i.hashId)).size).toBe(itens.length);
    expect(parsePciPage(html).map((i) => i.hashId)).toEqual(itens.map((i) => i.hashId));
  });
});

describe("helpers do PCI", () => {
  it("parsePrazo usa a última data (intervalos e prorrogações)", () => {
    expect(parsePrazo("10/02 a11/03/2027")?.toISOString()).toBe("2027-03-12T02:59:59.000Z");
    expect(parsePrazo("Prorrogado até07/01/2027")?.toISOString()).toBe("2027-01-08T02:59:59.000Z");
    expect(parsePrazo("sem data")).toBeUndefined();
  });

  it("extractMunicipio", () => {
    expect(extractMunicipio("Câmara Municipal de Guapé - MG")).toBe("Guapé");
    expect(extractMunicipio("Prefeitura do Rio de Janeiro")).toBe("Rio de Janeiro");
    expect(extractMunicipio("USP - Universidade de São Paulo")).toBeUndefined();
  });

  it("paginasParaRegras deriva regiões das UFs e municípios", () => {
    expect(
      paginasParaRegras([{ ufs: ["SP", "BA"], codigosIbge: [], municipios: [] }]).sort(),
    ).toEqual(["nacional", "nordeste", "sudeste"]);
    expect(
      paginasParaRegras([{ ufs: [], codigosIbge: ["4314902"], municipios: [{ uf: "RS" }] }]).sort(),
    ).toEqual(["nacional", "sul"]);
    expect(paginasParaRegras([{ ufs: [], codigosIbge: [], municipios: [] }])).toHaveLength(6);
  });
});
