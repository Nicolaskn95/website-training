"use server";

import { revalidatePath } from "next/cache";
import { isValidObjectId } from "mongoose";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Concurso } from "@/models/Concurso";
import type { ActionState } from "./types";

export async function toggleFavorite(id: string, isFavorite: boolean): Promise<ActionState> {
  try {
    await requireAuth();
    if (!isValidObjectId(id)) return { ok: false, message: "Concurso inválido." };
    await connectDB();
    await Concurso.updateOne({ _id: id }, { $set: { isFavorite } });
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    if (err instanceof UnauthorizedError) return { ok: false, message: err.message };
    console.error("[favorito]", err);
    return { ok: false, message: "Não foi possível atualizar o favorito." };
  }
}
