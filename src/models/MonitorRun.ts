import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";

const providerResultSchema = new Schema(
  {
    nome: { type: String, required: true },
    ok: { type: Boolean, required: true },
    coletados: { type: Number, default: 0 },
    descartados: { type: Number, default: 0 },
    novos: { type: Number, default: 0 },
    duracaoMs: { type: Number, default: 0 },
    erro: { type: String },
  },
  { _id: false },
);

const monitorRunSchema = new Schema(
  {
    trigger: { type: String, enum: ["cron", "manual"], required: true },
    startedAt: { type: Date, required: true },
    finishedAt: { type: Date },
    regrasAtivas: { type: Number, default: 0 },
    providers: { type: [providerResultSchema], default: [] },
    novos: { type: Number, default: 0 },
    correspondencias: { type: Number, default: 0 },
    notificados: { type: Number, default: 0 },
    pendentes: { type: Number, default: 0 },
    erro: { type: String },
  },
  { versionKey: false },
);

// Histórico de execuções expira em 30 dias.
monitorRunSchema.index({ startedAt: -1 });
monitorRunSchema.index({ finishedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export type MonitorRunDoc = InferSchemaType<typeof monitorRunSchema> & { _id: Types.ObjectId };

export const MonitorRun: Model<MonitorRunDoc> =
  (models.MonitorRun as Model<MonitorRunDoc>) ??
  model<MonitorRunDoc>("MonitorRun", monitorRunSchema);
