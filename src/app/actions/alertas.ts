"use server";

import { revalidatePath } from "next/cache";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { splitList } from "@/lib/normalize";
import { UF_SIGLAS } from "@/lib/ufs";
import { AlertRule } from "@/models/AlertRule";
import { resolveMunicipios } from "@/services/ibge";
import type { ActionState } from "./types";

const keywordList = z
  .array(z.string().max(60, "Cada termo deve ter até 60 caracteres."))
  .max(50, "Use no máximo 50 termos.");

const ruleSchema = z
  .object({
    nome: z.string().trim().min(1, "Dê um nome à regra.").max(80, "Máximo de 80 caracteres."),
    ativo: z.boolean(),
    ufs: z.array(z.enum(UF_SIGLAS)),
    codigosIbge: z
      .array(z.string().regex(/^\d{7}$/, "Códigos IBGE têm 7 dígitos."))
      .max(100, "Use no máximo 100 municípios."),
    includeKeywords: keywordList,
    excludeKeywords: keywordList,
  })
  .refine(
    (r) => r.ufs.length + r.codigosIbge.length + r.includeKeywords.length > 0,
    { message: "Informe ao menos uma UF, um município ou uma palavra-chave.", path: ["nome"] },
  );

function parseForm(formData: FormData) {
  return ruleSchema.safeParse({
    nome: formData.get("nome") ?? "",
    ativo: formData.get("ativo") === "on",
    ufs: formData.getAll("ufs").map(String),
    codigosIbge: splitList(String(formData.get("codigosIbge") ?? "")).map((c) =>
      c.replace(/\D/g, ""),
    ),
    includeKeywords: splitList(String(formData.get("includeKeywords") ?? "")),
    excludeKeywords: splitList(String(formData.get("excludeKeywords") ?? "")),
  });
}

function revalidar() {
  revalidatePath("/alertas");
  revalidatePath("/");
}

function falha(err: unknown): ActionState {
  if (err instanceof UnauthorizedError) return { ok: false, message: err.message };
  console.error("[alertas]", err);
  return { ok: false, message: "Não foi possível salvar. Tente novamente." };
}

async function salvar(id: string | null, formData: FormData): Promise<ActionState> {
  try {
    await requireAuth();
    if (id !== null && !isValidObjectId(id)) return { ok: false, message: "Regra inválida." };

    const parsed = parseForm(formData);
    if (!parsed.success) {
      return { ok: false, errors: z.flattenError(parsed.error).fieldErrors };
    }
    const data = parsed.data;

    let municipios: Awaited<ReturnType<typeof resolveMunicipios>>["municipios"];
    try {
      const r = await resolveMunicipios(data.codigosIbge);
      if (r.invalidos.length) {
        return {
          ok: false,
          errors: { codigosIbge: [`Códigos não encontrados no IBGE: ${r.invalidos.join(", ")}`] },
        };
      }
      municipios = r.municipios;
    } catch (err) {
      console.error("[alertas] IBGE", err);
      return {
        ok: false,
        errors: { codigosIbge: ["Não foi possível consultar o IBGE agora. Tente novamente."] },
      };
    }

    await connectDB();
    if (id === null) {
      await AlertRule.create({ ...data, municipios });
    } else {
      const res = await AlertRule.updateOne({ _id: id }, { $set: { ...data, municipios } });
      if (res.matchedCount === 0) return { ok: false, message: "Regra não encontrada." };
    }
    revalidar();
    return { ok: true, message: id === null ? "Regra criada." : "Regra atualizada." };
  } catch (err) {
    return falha(err);
  }
}

export async function createRule(_prev: ActionState, formData: FormData) {
  return salvar(null, formData);
}

export async function updateRule(id: string, _prev: ActionState, formData: FormData) {
  return salvar(id, formData);
}

export async function toggleRule(id: string, ativo: boolean): Promise<ActionState> {
  try {
    await requireAuth();
    if (!isValidObjectId(id)) return { ok: false, message: "Regra inválida." };
    await connectDB();
    await AlertRule.updateOne({ _id: id }, { $set: { ativo } });
    revalidar();
    return { ok: true, message: ativo ? "Regra ativada." : "Regra pausada." };
  } catch (err) {
    return falha(err);
  }
}

export async function deleteRule(id: string): Promise<ActionState> {
  try {
    await requireAuth();
    if (!isValidObjectId(id)) return { ok: false, message: "Regra inválida." };
    await connectDB();
    await AlertRule.deleteOne({ _id: id });
    revalidar();
    return { ok: true, message: "Regra excluída." };
  } catch (err) {
    return falha(err);
  }
}
