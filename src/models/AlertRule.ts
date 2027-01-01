import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";

const municipioSchema = new Schema(
  {
    codigoIbge: { type: String, required: true },
    nome: { type: String, required: true },
    uf: { type: String, required: true },
  },
  { _id: false },
);

const alertRuleSchema = new Schema(
  {
    nome: { type: String, required: true, trim: true },
    ativo: { type: Boolean, default: true },
    ufs: { type: [String], default: [] },
    codigosIbge: { type: [String], default: [] },
    /** Municípios resolvidos via API do IBGE a partir de `codigosIbge`. */
    municipios: { type: [municipioSchema], default: [] },
    includeKeywords: { type: [String], default: [] },
    excludeKeywords: { type: [String], default: [] },
  },
  { timestamps: true, versionKey: false },
);

alertRuleSchema.index({ ativo: 1 });

export type AlertRuleDoc = InferSchemaType<typeof alertRuleSchema> & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const AlertRule: Model<AlertRuleDoc> =
  (models.AlertRule as Model<AlertRuleDoc>) ?? model<AlertRuleDoc>("AlertRule", alertRuleSchema);
