import { z } from "zod";
import type { AlertRuleDoc } from "@/models/AlertRule";

export const FONTES = ["querido-diario", "pci-concursos"] as const;
export type Fonte = (typeof FONTES)[number];

export const STATUS = ["aberto", "previsto", "encerrado"] as const;
export type StatusConcurso = (typeof STATUS)[number];

/** Item normalizado produzido por um provider, validado antes de ir para o banco. */
export const concursoInputSchema = z.object({
  hashId: z.string().regex(/^[a-f0-9]{64}$/),
  titulo: z.string().trim().min(3).max(500),
  orgao: z.string().trim().min(2).max(300),
  uf: z.string().length(2).optional(),
  municipio: z.string().trim().max(120).optional(),
  codigoIbge: z.string().regex(/^\d{7}$/).optional(),
  banca: z.string().trim().max(200).optional(),
  salario: z.string().trim().max(120).optional(),
  vagas: z.number().int().nonnegative().optional(),
  cargos: z.string().trim().max(500).optional(),
  escolaridade: z.string().trim().max(200).optional(),
  prazoInscricao: z.date().optional(),
  url: z.url(),
  fonte: z.enum(FONTES),
  status: z.enum(STATUS),
  resumo: z.string().trim().max(2000).optional(),
});

export type ConcursoInput = z.infer<typeof concursoInputSchema>;

export interface ProviderContext {
  rules: AlertRuleDoc[];
  signal: AbortSignal;
}

export interface Provider {
  nome: Fonte;
  collect(ctx: ProviderContext): Promise<ConcursoInput[]>;
}
