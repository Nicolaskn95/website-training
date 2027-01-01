import * as cheerio from "cheerio";
import { canonicalHash, normalizeUrl } from "@/lib/hash";
import { isUF, regiaoDaUF, REGIOES, type Regiao } from "@/lib/ufs";
import type { ConcursoInput, Provider } from "./types";

const BASE_URL = "https://www.pciconcursos.com.br/concursos";
const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

type PciPagina = Regiao | "nacional";

/** Última data dd/mm/aaaa do texto (cobre "06/01 a 05/07/2027", "Prorrogado até10/01/2027"). */
export function parsePrazo(texto: string): Date | undefined {
  const datas = [...texto.matchAll(/(\d{2})\/(\d{2})\/(\d{4})/g)];
  const ultima = datas.at(-1);
  if (!ultima) return undefined;
  const [, dd, mm, yyyy] = ultima;
  const d = new Date(`${yyyy}-${mm}-${dd}T23:59:59-03:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** "Prefeitura de Rio Claro" → "Rio Claro"; "Câmara Municipal de Guapé - MG" → "Guapé". */
export function extractMunicipio(orgao: string): string | undefined {
  const m =
    /^(?:prefeitura|c[âa]mara)(?:\s+municipal)?\s+(?:de|do|da|dos|das)\s+(.+?)(?:\s+-\s+[A-Z]{2})?$/i.exec(
      orgao.trim(),
    );
  if (!m) return undefined;
  // "Prefeitura da Estância Turística de Itu" → "Itu"
  return m[1]
    .replace(/^est[âa]ncia\s+(?:tur[íi]stica|hidromineral|clim[áa]tica|balne[áa]ria)\s+(?:de|do|da)\s+/i, "")
    .trim();
}

function parseVagas(texto: string): number | undefined {
  const m = /(\d[\d.]*)\s+vagas?\b/i.exec(texto);
  return m ? Number(m[1].replace(/\./g, "")) : undefined;
}

function parseSalario(texto: string): string | undefined {
  return /(?:até\s+)?R\$\s*[\d.]+(?:,\d{2})?/i.exec(texto)?.[0].replace(/\s+/g, " ");
}

/**
 * Converte uma página de listagem do PCI em itens normalizados.
 * A página tem cabeçalhos `div.ua#UF` seguidos dos itens `div.na` / `div.da`.
 */
export function parsePciPage(html: string): ConcursoInput[] {
  const $ = cheerio.load(html);
  const itens: ConcursoInput[] = [];
  let ufAtual: string | undefined;

  $("div.ua, div.na, div.da").each((_, node) => {
    const el = $(node);
    if (el.hasClass("ua")) {
      const id = el.attr("id") ?? "";
      ufAtual = isUF(id) ? id : undefined;
      return;
    }

    const link = el.find(".ca a").first();
    const url = el.attr("data-url") || link.attr("href");
    const orgao = link.text().replace(/\s+/g, " ").trim();
    if (!url || !orgao) return;

    const titulo = (link.attr("title") || orgao).replace(/\s+/g, " ").trim();
    const ccUf = el.find(".cc").text().trim().toUpperCase();
    const uf = isUF(ccUf) ? ccUf : ufAtual;

    const cd = el.find(".cd").first();
    const resumoVagas = cd.clone().children().remove().end().text().trim();
    const span = cd.children("span").first();
    const escolaridade = span.children("span").first().text().trim() || undefined;
    const cargos = span.clone().children().remove().end().text().trim() || undefined;

    itens.push({
      hashId: canonicalHash({ fonte: "pci-concursos", url: normalizeUrl(url) }),
      titulo,
      orgao,
      uf,
      municipio: extractMunicipio(orgao),
      salario: parseSalario(resumoVagas),
      vagas: parseVagas(resumoVagas),
      cargos,
      escolaridade,
      prazoInscricao: parsePrazo(el.find(".ce").text()),
      url,
      fonte: "pci-concursos",
      status: "aberto",
    });
  });

  return itens;
}

/** Páginas regionais necessárias para cobrir as UFs das regras ativas. */
export function paginasParaRegras(
  rules: { ufs: string[]; codigosIbge: string[]; municipios: { uf: string }[] }[],
): PciPagina[] {
  const regioes = new Set<Regiao>();
  for (const r of rules) {
    if (r.ufs.length === 0 && r.codigosIbge.length === 0) return [...REGIOES, "nacional"];
    for (const uf of [...r.ufs, ...r.municipios.map((m) => m.uf)]) {
      if (isUF(uf)) regioes.add(regiaoDaUF(uf));
    }
  }
  return [...regioes, "nacional"];
}

export const pciConcursosProvider: Provider = {
  nome: "pci-concursos",
  async collect({ rules, signal }) {
    const paginas = paginasParaRegras(rules);
    const resultados = await Promise.allSettled(
      paginas.map(async (pagina) => {
        const res = await fetch(`${BASE_URL}/${pagina}/`, {
          headers: { "user-agent": USER_AGENT, accept: "text/html" },
          signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`PCI /${pagina}/ respondeu ${res.status}`);
        return parsePciPage(await res.text());
      }),
    );

    const falhas = resultados.filter((r) => r.status === "rejected");
    if (falhas.length === resultados.length) {
      throw (falhas[0] as PromiseRejectedResult).reason;
    }
    // Um mesmo concurso pode aparecer em mais de uma página: deduplica por hash.
    const porHash = new Map<string, ConcursoInput>();
    for (const r of resultados) {
      if (r.status === "fulfilled") for (const item of r.value) porHash.set(item.hashId, item);
    }
    return [...porHash.values()];
  },
};
