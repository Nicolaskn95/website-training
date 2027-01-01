import { describe, expect, it } from "vitest";
import { gazetteToConcurso, tituloDoTrecho } from "@/services/providers/querido-diario";
import { editalButton, escapeHtml, formatConcursoMessage } from "@/services/telegram";

describe("telegram", () => {
  it("escapa HTML", () => {
    expect(escapeHtml("<b>A & B</b>")).toBe("&lt;b&gt;A &amp; B&lt;/b&gt;");
  });

  it("formata a mensagem com campos opcionais e escapa conteúdo", () => {
    const msg = formatConcursoMessage(
      {
        titulo: "Edital <01/2027>",
        orgao: "Prefeitura de Itu",
        uf: "SP",
        municipio: "Itu",
        salario: "até R$ 18.847,36",
        vagas: 94,
        prazoInscricao: new Date("2027-01-12T02:59:59Z"),
        url: "https://example.com",
        fonte: "pci-concursos",
        status: "aberto",
      },
      ["TI em SP"],
    );
    expect(msg).toContain("🏛 <b>Prefeitura de Itu</b>");
    expect(msg).toContain("Edital &lt;01/2027&gt;");
    expect(msg).toContain("📍 Itu / SP");
    expect(msg).toContain("💰 94 vagas · até R$ 18.847,36");
    expect(msg).toContain("Inscrições até <b>11/01/2027</b>");
    expect(msg).toContain("🏷 TI em SP");
  });

  it("só cria botão para URLs públicas", () => {
    expect(editalButton("https://www.pciconcursos.com.br/x")?.inline_keyboard[0][0].url).toBe(
      "https://www.pciconcursos.com.br/x",
    );
    expect(editalButton("http://localhost:3000")).toBeUndefined();
    expect(editalButton("javascript:alert(1)")).toBeUndefined();
  });
});

describe("querido diário", () => {
  const gazette = {
    territory_id: "3509502",
    date: "2026-12-24",
    url: "https://data.queridodiario.ok.org.br/3509502/2026-12-24/abc.pdf",
    territory_name: "Campinas",
    state_code: "SP",
    excerpts: ["Diretor do DAGP\n\nEDITAL DE ABERTURA DE INSCRIÇÕES - CONCURSO PÚBLICO 01/2027\n\nA Fundação Vunesp…"],
    edition: "13974",
    is_extra_edition: false,
  };

  it("converte diário em concurso com IBGE, título e banca", () => {
    const c = gazetteToConcurso(gazette);
    expect(c).toMatchObject({
      codigoIbge: "3509502",
      uf: "SP",
      municipio: "Campinas",
      banca: "Vunesp",
      status: "aberto",
      titulo: "EDITAL DE ABERTURA DE INSCRIÇÕES - CONCURSO PÚBLICO 01/2027",
    });
    expect(gazetteToConcurso(gazette).hashId).toBe(c.hashId);
  });

  it("marca como previsto quando autoriza a realização", () => {
    const c = gazetteToConcurso({
      ...gazette,
      excerpts: ["DECRETO Nº 10 - Autoriza a realização de concurso público para o quadro da saúde"],
    });
    expect(c.status).toBe("previsto");
  });

  it("usa título genérico sem linha relevante", () => {
    expect(tituloDoTrecho(["texto qualquer"], "Itu")).toBe("Menção a concurso no Diário Oficial de Itu");
  });
});
