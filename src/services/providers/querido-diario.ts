import { z } from "zod";
import { canonicalHash } from "@/lib/hash";
import { isUF } from "@/lib/ufs";
import type { ConcursoInput, Provider } from "./types";

/** A API saiu de api.queridodiario.ok.org.br; o endereço pode ser sobrescrito por env. */
const API_URL = process.env.QUERIDO_DIARIO_API_URL || "https://api.queridodiario.org.br";
const LOTE_TERRITORIOS = 20;
/** Janela larga: se o cron falhar alguns dias, nada se perde (a deduplicação evita repetidos). */
const JANELA_DIAS = 7;

/** Termos de abertura/autorização, para reduzir ruído de convocações e homologações. */
export const QUERY =
  '("concurso público" | "processo seletivo") + ("edital de abertura" | "abertura de inscrições" | "abertura das inscrições" | "inscrições abertas" | "autoriza a realização")';

const gazetteSchema = z.object({
  territory_id: z.string(),
  date: z.string(),
  url: z.string(),
  territory_name: z.string(),
  state_code: z.string(),
  excerpts: z.array(z.string()).default([]),
  edition: z.string().nullable().optional(),
  is_extra_edition: z.boolean().nullable().optional(),
});

const responseSchema = z.object({
  total_gazettes: z.number(),
  gazettes: z.array(gazetteSchema),
});

export type Gazette = z.infer<typeof gazetteSchema>;

const PREVISTO_RE =
  /autoriza\w*\s+(?:a\s+)?realiza|comiss[aã]o\s+(?:especial\s+)?(?:organizadora|de\s+concurso)|contrata\w*\s+(?:de\s+)?(?:empresa|banca|institui)|dispensa\s+de\s+licita/i;

const BANCA_RE =
  /\b(FGV|Cebraspe|Cespe|Vunesp|FCC|IBFC|Idecan|Instituto AOCP|AOCP|Quadrix|Ibade|Fundatec|Consulplan|Objetiva Concursos|Instituto Access|Selecon|Fepese|Iades|Cetro|Igeduc|Legalle|Instituto Mais|IBAM|Avança SP|Fundação La Salle|Omni|Ameosc|IBGP|Fundep|Gestão Concurso|Rbo)\b/i;

const LINHA_TITULO_RE = /(concurso|processo seletivo|edital|inscri[cç][oõ]es)/i;

function limpar(texto: string): string {
  return texto
    .replace(/<[^>]+>/g, " ")
    .replace(/-\s*\n\s*/g, "") // hifenização de quebra de linha
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** Usa a primeira linha do trecho que fala de concurso/edital como título. */
export function tituloDoTrecho(excerpts: string[], municipio: string): string {
  for (const ex of excerpts) {
    for (const linha of limpar(ex).split(/\n+/)) {
      const l = linha.trim();
      if (l.length >= 12 && LINHA_TITULO_RE.test(l)) {
        return l.length > 180 ? `${l.slice(0, 180)}…` : l;
      }
    }
  }
  return `Menção a concurso no Diário Oficial de ${municipio}`;
}

export function gazetteToConcurso(g: Gazette): ConcursoInput {
  const excerpts = g.excerpts.map(limpar).filter(Boolean);
  const resumo = excerpts.join("\n…\n").replace(/\s*\n\s*/g, " ").slice(0, 2000);
  const uf = g.state_code.toUpperCase();
  return {
    hashId: canonicalHash({
      fonte: "querido-diario",
      territoryId: g.territory_id,
      date: g.date,
      edition: g.edition ?? "",
      extra: g.is_extra_edition ?? false,
    }),
    titulo: tituloDoTrecho(g.excerpts, g.territory_name),
    orgao: `Diário Oficial de ${g.territory_name} (${g.date.split("-").reverse().join("/")})`,
    uf: isUF(uf) ? uf : undefined,
    municipio: g.territory_name,
    codigoIbge: /^\d{7}$/.test(g.territory_id) ? g.territory_id : undefined,
    banca: BANCA_RE.exec(resumo)?.[1],
    url: g.url,
    fonte: "querido-diario",
    status: PREVISTO_RE.test(resumo) ? "previsto" : "aberto",
    resumo: resumo || undefined,
  };
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

async function buscarLote(territorios: string[], signal: AbortSignal): Promise<Gazette[]> {
  const params = new URLSearchParams({
    querystring: QUERY,
    scraped_since: isoDate(new Date(Date.now() - JANELA_DIAS * 86_400_000)),
    size: "50",
    excerpt_size: "400",
    number_of_excerpts: "3",
    sort_by: "descending_date",
    pre_tags: "",
    post_tags: "",
  });
  for (const t of territorios) params.append("territory_ids", t);

  const res = await fetch(`${API_URL}/gazettes?${params}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Querido Diário respondeu ${res.status}`);
  return responseSchema.parse(await res.json()).gazettes;
}

export const queridoDiarioProvider: Provider = {
  nome: "querido-diario",
  async collect({ rules, signal }) {
    const territorios = [...new Set(rules.flatMap((r) => r.codigosIbge))];
    if (territorios.length === 0) return [];

    const lotes: string[][] = [];
    for (let i = 0; i < territorios.length; i += LOTE_TERRITORIOS) {
      lotes.push(territorios.slice(i, i + LOTE_TERRITORIOS));
    }
    const resultados = await Promise.allSettled(lotes.map((l) => buscarLote(l, signal)));
    const falhas = resultados.filter((r) => r.status === "rejected");
    if (falhas.length === resultados.length) {
      throw (falhas[0] as PromiseRejectedResult).reason;
    }
    return resultados.flatMap((r) =>
      r.status === "fulfilled" ? r.value.map(gazetteToConcurso) : [],
    );
  },
};
