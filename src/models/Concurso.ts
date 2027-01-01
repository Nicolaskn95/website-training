import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";
import { FONTES, STATUS } from "@/services/providers/types";

const concursoSchema = new Schema(
  {
    hashId: { type: String, required: true, unique: true },
    titulo: { type: String, required: true },
    orgao: { type: String, required: true },
    uf: { type: String },
    municipio: { type: String },
    codigoIbge: { type: String },
    banca: { type: String },
    salario: { type: String },
    vagas: { type: Number },
    cargos: { type: String },
    escolaridade: { type: String },
    prazoInscricao: { type: Date },
    url: { type: String, required: true },
    fonte: { type: String, enum: FONTES, required: true },
    status: { type: String, enum: STATUS, required: true, default: "aberto" },
    resumo: { type: String },
    /** Texto normalizado (sem acentos) usado na busca e no matcher. */
    searchText: { type: String, required: true },
    isFavorite: { type: Boolean, default: false },
    matchedRuleIds: { type: [Schema.Types.ObjectId], ref: "AlertRule", default: [] },
    notifiedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

concursoSchema.index({ createdAt: -1 });
concursoSchema.index({ uf: 1, createdAt: -1 });
concursoSchema.index({ isFavorite: 1, createdAt: -1 });
concursoSchema.index(
  { notifiedAt: 1, createdAt: 1 },
  { partialFilterExpression: { "matchedRuleIds.0": { $exists: true } } },
);

export type ConcursoDoc = InferSchemaType<typeof concursoSchema> & {
  _id: Types.ObjectId;
  createdAt: Date;
};

export const Concurso: Model<ConcursoDoc> =
  (models.Concurso as Model<ConcursoDoc>) ?? model<ConcursoDoc>("Concurso", concursoSchema);
