import { z } from "zod";

const municipioSchema = z.object({
  id: z.number(),
  nome: z.string(),
  microrregiao: z
    .object({ mesorregiao: z.object({ UF: z.object({ sigla: z.string() }) }) })
    .nullable()
    .optional(),
  "regiao-imediata": z
    .object({ "regiao-intermediaria": z.object({ UF: z.object({ sigla: z.string() }) }) })
    .nullable()
    .optional(),
});

export interface MunicipioIbge {
  codigoIbge: string;
  nome: string;
  uf: string;
}

/**
 * Resolve códigos IBGE de municípios (7 dígitos) em nome + UF.
 * Retorna também os códigos que não existem.
 */
export async function resolveMunicipios(
  codigos: string[],
): Promise<{ municipios: MunicipioIbge[]; invalidos: string[] }> {
  if (codigos.length === 0) return { municipios: [], invalidos: [] };

  const url = `https://servicodados.ibge.gov.br/api/v1/localidades/municipios/${codigos.join("|")}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!res.ok) throw new Error(`API do IBGE respondeu ${res.status}`);

  const body: unknown = await res.json();
  // Com um único código a API devolve um objeto (ou [] se não existir).
  const lista = z.array(municipioSchema).parse(Array.isArray(body) ? body : [body]);

  const municipios = lista.flatMap((m): MunicipioIbge[] => {
    const uf =
      m.microrregiao?.mesorregiao.UF.sigla ??
      m["regiao-imediata"]?.["regiao-intermediaria"].UF.sigla;
    return uf ? [{ codigoIbge: String(m.id), nome: m.nome, uf }] : [];
  });
  const encontrados = new Set(municipios.map((m) => m.codigoIbge));
  return { municipios, invalidos: codigos.filter((c) => !encontrados.has(c)) };
}
