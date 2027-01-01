import "server-only";
// Usadas na renderização: os componentes chamam `connection()` antes, para que
// as consultas rodem só em tempo de requisição (nunca no prerender do build).
import type { QueryFilter } from "mongoose";
import { z } from "zod";
import { isTelegramConfigured } from "@/lib/env";
import { connectDB } from "@/lib/mongodb";
import { normalize } from "@/lib/normalize";
import { UF_SIGLAS } from "@/lib/ufs";
import { AlertRule } from "@/models/AlertRule";
import { Concurso, type ConcursoDoc } from "@/models/Concurso";
import { MonitorRun } from "@/models/MonitorRun";
import { FONTES } from "@/services/providers/types";

export const PAGE_SIZE = 20;

const PERIODOS = { "24h": 1, "7d": 7, "30d": 30 } as const;

const emptyToUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

export const filtrosSchema = z.object({
  q: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()).catch(undefined),
  uf: z.preprocess(emptyToUndefined, z.enum(UF_SIGLAS).optional()).catch(undefined),
  fonte: z.preprocess(emptyToUndefined, z.enum(FONTES).optional()).catch(undefined),
  status: z
    .preprocess(emptyToUndefined, z.enum(["aberto", "previsto", "encerrado"]).optional())
    .catch(undefined),
  periodo: z
    .preprocess(emptyToUndefined, z.enum(["24h", "7d", "30d"]).optional())
    .catch(undefined),
  favoritos: z.preprocess((v) => v === "1", z.boolean()).catch(false),
  alertas: z.preprocess((v) => v === "1", z.boolean()).catch(false),
  page: z.coerce.number().int().min(1).max(500).catch(1),
});

export type Filtros = z.infer<typeof filtrosSchema>;

export function parseFiltros(sp: Record<string, string | string[] | undefined>): Filtros {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return filtrosSchema.parse(Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, first(v)])));
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildQuery(f: Filtros): QueryFilter<ConcursoDoc> {
  const and: QueryFilter<ConcursoDoc>[] = [];
  const agora = new Date();

  if (f.q) {
    const termo = normalize(f.q);
    if (termo) and.push({ searchText: { $regex: escapeRegex(termo) } });
  }
  if (f.uf) and.push({ uf: f.uf });
  if (f.fonte) and.push({ fonte: f.fonte });
  if (f.favoritos) and.push({ isFavorite: true });
  if (f.alertas) and.push({ "matchedRuleIds.0": { $exists: true } });
  if (f.periodo) {
    and.push({ createdAt: { $gte: new Date(agora.getTime() - PERIODOS[f.periodo] * 86_400_000) } });
  }
  if (f.status === "aberto") {
    and.push({ status: "aberto" }, { $or: [{ prazoInscricao: null }, { prazoInscricao: { $gte: agora } }] });
  } else if (f.status === "previsto") {
    and.push({ status: "previsto" });
  } else if (f.status === "encerrado") {
    and.push({ $or: [{ status: "encerrado" }, { prazoInscricao: { $lt: agora } }] });
  }
  return and.length ? { $and: and } : {};
}

/** Formato serializável entregue aos componentes. */
export interface ConcursoDTO {
  id: string;
  titulo: string;
  orgao: string;
  uf?: string;
  municipio?: string;
  banca?: string;
  salario?: string;
  vagas?: number;
  cargos?: string;
  escolaridade?: string;
  prazoInscricao?: string;
  url: string;
  fonte: string;
  status: "aberto" | "previsto" | "encerrado";
  resumo?: string;
  isFavorite: boolean;
  matchedRules: string[];
  createdAt: string;
}

export async function getConcursos(f: Filtros) {
  await connectDB();
  const query = buildQuery(f);
  const [docs, total, regras] = await Promise.all([
    Concurso.find(query, { searchText: 0 })
      .sort({ createdAt: -1, _id: -1 })
      .skip((f.page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    Concurso.countDocuments(query),
    AlertRule.find({}, { nome: 1 }).lean(),
  ]);
  const nomes = new Map(regras.map((r) => [String(r._id), r.nome]));
  const agora = Date.now();

  const itens: ConcursoDTO[] = docs.map((d) => ({
    id: String(d._id),
    titulo: d.titulo,
    orgao: d.orgao,
    uf: d.uf ?? undefined,
    municipio: d.municipio ?? undefined,
    banca: d.banca ?? undefined,
    salario: d.salario ?? undefined,
    vagas: d.vagas ?? undefined,
    cargos: d.cargos ?? undefined,
    escolaridade: d.escolaridade ?? undefined,
    prazoInscricao: d.prazoInscricao?.toISOString(),
    url: d.url,
    fonte: d.fonte,
    status:
      d.status === "aberto" && d.prazoInscricao && d.prazoInscricao.getTime() < agora
        ? "encerrado"
        : d.status,
    resumo: d.resumo ?? undefined,
    isFavorite: !!d.isFavorite,
    matchedRules: d.matchedRuleIds.map((id) => nomes.get(String(id))).filter((n): n is string => !!n),
    createdAt: d.createdAt.toISOString(),
  }));

  return { itens, total, paginas: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getStatus() {
  await connectDB();
  const desde24h = new Date(Date.now() - 86_400_000);
  const [ultima, total, novos24h, favoritos, alertas, regrasAtivas, regrasTotal] = await Promise.all([
    MonitorRun.findOne({ finishedAt: { $ne: null } }).sort({ startedAt: -1 }).lean(),
    Concurso.estimatedDocumentCount(),
    Concurso.countDocuments({ createdAt: { $gte: desde24h } }),
    Concurso.countDocuments({ isFavorite: true }),
    Concurso.countDocuments({ "matchedRuleIds.0": { $exists: true } }),
    AlertRule.countDocuments({ ativo: true }),
    AlertRule.estimatedDocumentCount(),
  ]);

  return {
    ultima: ultima
      ? {
          trigger: ultima.trigger,
          startedAt: ultima.startedAt.toISOString(),
          finishedAt: ultima.finishedAt?.toISOString(),
          providers: ultima.providers.map((p) => ({
            nome: p.nome,
            ok: p.ok,
            coletados: p.coletados ?? 0,
            novos: p.novos ?? 0,
            erro: p.erro ?? undefined,
          })),
          novos: ultima.novos ?? 0,
          notificados: ultima.notificados ?? 0,
          pendentes: ultima.pendentes ?? 0,
          erro: ultima.erro ?? undefined,
        }
      : null,
    total,
    novos24h,
    favoritos,
    alertas,
    regrasAtivas,
    regrasTotal,
    telegramConfigurado: isTelegramConfigured(),
  };
}

export type StatusDTO = Awaited<ReturnType<typeof getStatus>>;

export interface RuleDTO {
  id: string;
  nome: string;
  ativo: boolean;
  ufs: string[];
  codigosIbge: string[];
  municipios: { codigoIbge: string; nome: string; uf: string }[];
  includeKeywords: string[];
  excludeKeywords: string[];
  correspondencias: number;
  createdAt: string;
}

export async function getRules(): Promise<RuleDTO[]> {
  await connectDB();
  const [regras, contagens] = await Promise.all([
    AlertRule.find().sort({ ativo: -1, createdAt: -1 }).lean(),
    Concurso.aggregate<{ _id: unknown; n: number }>([
      { $match: { "matchedRuleIds.0": { $exists: true } } },
      { $unwind: "$matchedRuleIds" },
      { $group: { _id: "$matchedRuleIds", n: { $sum: 1 } } },
    ]),
  ]);
  const porRegra = new Map(contagens.map((c) => [String(c._id), c.n]));
  return regras.map((r) => ({
    id: String(r._id),
    nome: r.nome,
    ativo: r.ativo ?? true,
    ufs: r.ufs,
    codigosIbge: r.codigosIbge,
    municipios: r.municipios.map((m) => ({ codigoIbge: m.codigoIbge, nome: m.nome, uf: m.uf })),
    includeKeywords: r.includeKeywords,
    excludeKeywords: r.excludeKeywords,
    correspondencias: porRegra.get(String(r._id)) ?? 0,
    createdAt: r.createdAt.toISOString(),
  }));
}
