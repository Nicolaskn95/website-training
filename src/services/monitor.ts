import "server-only";
import type { AnyBulkWriteOperation, Types } from "mongoose";
import { isTelegramConfigured } from "@/lib/env";
import { connectDB } from "@/lib/mongodb";
import { AlertRule, type AlertRuleDoc } from "@/models/AlertRule";
import { Concurso, type ConcursoDoc } from "@/models/Concurso";
import { MonitorRun } from "@/models/MonitorRun";
import { buildSearchText, matchRules } from "@/services/matcher";
import { pciConcursosProvider } from "@/services/providers/pci-concursos";
import { queridoDiarioProvider } from "@/services/providers/querido-diario";
import { concursoInputSchema, type ConcursoInput, type Provider } from "@/services/providers/types";
import {
  editalButton,
  sendConcursoAlert,
  sendTelegramMessage,
  sleep,
  TELEGRAM_SEND_INTERVAL_MS,
  TelegramError,
} from "@/services/telegram";

const PROVIDERS: Provider[] = [pciConcursosProvider, queridoDiarioProvider];
const PROVIDER_TIMEOUT_MS = 25_000;
/** Máximo de alertas individuais por execução; o excedente vira uma mensagem-resumo. */
const MAX_ALERTAS = 20;
/** Orçamento total, abaixo do maxDuration (60s) da função na Vercel. */
const ORCAMENTO_MS = 50_000;

export interface ProviderSummary {
  nome: string;
  ok: boolean;
  coletados: number;
  descartados: number;
  novos: number;
  duracaoMs: number;
  erro?: string;
}

export interface MonitorSummary {
  runId: string;
  trigger: "cron" | "manual";
  regrasAtivas: number;
  providers: ProviderSummary[];
  novos: number;
  correspondencias: number;
  notificados: number;
  pendentes: number;
  erroTelegram?: string;
  telegramConfigurado: boolean;
  duracaoMs: number;
}

function mensagemErro(err: unknown): string {
  if (err instanceof Error) {
    return err.name === "TimeoutError" || err.name === "AbortError"
      ? "tempo esgotado"
      : err.message.slice(0, 500);
  }
  return String(err).slice(0, 500);
}

async function coletar(rules: AlertRuleDoc[]) {
  return Promise.all(
    PROVIDERS.map(async (p) => {
      const t0 = Date.now();
      try {
        const brutos = await p.collect({ rules, signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS) });
        const validos: ConcursoInput[] = [];
        for (const item of brutos) {
          const r = concursoInputSchema.safeParse(item);
          if (r.success) validos.push(r.data);
        }
        return {
          resumo: {
            nome: p.nome,
            ok: true,
            coletados: validos.length,
            descartados: brutos.length - validos.length,
            novos: 0,
            duracaoMs: Date.now() - t0,
          } as ProviderSummary,
          itens: validos,
        };
      } catch (err) {
        return {
          resumo: {
            nome: p.nome,
            ok: false,
            coletados: 0,
            descartados: 0,
            novos: 0,
            duracaoMs: Date.now() - t0,
            erro: mensagemErro(err),
          } as ProviderSummary,
          itens: [] as ConcursoInput[],
        };
      }
    }),
  );
}

/** Insere só o que ainda não existe (dedup por hashId) e devolve os ids novos. */
async function salvarNovos(itens: ConcursoInput[]): Promise<Types.ObjectId[]> {
  if (itens.length === 0) return [];
  const ops: AnyBulkWriteOperation<ConcursoDoc>[] = itens.map((item) => ({
    updateOne: {
      filter: { hashId: item.hashId },
      update: { $setOnInsert: { ...item, searchText: buildSearchText(item) } },
      upsert: true,
    },
  }));
  const res = await Concurso.bulkWrite(ops, { ordered: false });
  return Object.values(res.upsertedIds) as Types.ObjectId[];
}

async function aplicarRegras(novosIds: Types.ObjectId[], rules: AlertRuleDoc[]): Promise<number> {
  if (novosIds.length === 0 || rules.length === 0) return 0;
  const novos = await Concurso.find({ _id: { $in: novosIds } }).lean();
  const ops: AnyBulkWriteOperation<ConcursoDoc>[] = [];
  for (const c of novos) {
    const ids = matchRules(c, rules);
    if (ids.length) {
      ops.push({ updateOne: { filter: { _id: c._id }, update: { $set: { matchedRuleIds: ids } } } });
    }
  }
  if (ops.length) await Concurso.bulkWrite(ops, { ordered: false });
  return ops.length;
}

/**
 * Envia os alertas pendentes (correspondências com `notifiedAt` nulo, inclusive
 * sobras de execuções anteriores). Cada concurso é "reservado" atomicamente antes
 * do envio para que execuções simultâneas não dupliquem mensagens.
 */
async function notificarPendentes(inicio: number, baseUrl?: string) {
  const filtroPendente = { "matchedRuleIds.0": { $exists: true }, notifiedAt: null };
  // Sem Telegram as correspondências ficam só no painel; continuam pendentes e serão
  // enviadas (até 20 + resumo) se o Telegram for configurado depois.
  if (!isTelegramConfigured()) {
    return { notificados: 0, pendentes: await Concurso.countDocuments(filtroPendente), erroTelegram: undefined };
  }
  const pendentes = await Concurso.find(filtroPendente).sort({ createdAt: 1 }).limit(MAX_ALERTAS).lean();
  const totalPendentes = await Concurso.countDocuments(filtroPendente);

  const ruleIds = [...new Set(pendentes.flatMap((c) => c.matchedRuleIds.map(String)))];
  const nomes = new Map(
    (await AlertRule.find({ _id: { $in: ruleIds } }, { nome: 1 }).lean()).map((r) => [
      String(r._id),
      r.nome,
    ]),
  );

  let notificados = 0;
  let erroTelegram: string | undefined;

  for (const c of pendentes) {
    if (Date.now() - inicio > ORCAMENTO_MS) break;
    const reservado = await Concurso.findOneAndUpdate(
      { _id: c._id, notifiedAt: null },
      { $set: { notifiedAt: new Date() } },
    );
    if (!reservado) continue; // outra execução já pegou

    try {
      await sendConcursoAlert(
        c,
        c.matchedRuleIds.map((id) => nomes.get(String(id))).filter((n): n is string => !!n),
      );
      notificados++;
      await sleep(TELEGRAM_SEND_INTERVAL_MS);
    } catch (err) {
      await Concurso.updateOne({ _id: c._id }, { $set: { notifiedAt: null } });
      erroTelegram = mensagemErro(err);
      // 400 costuma ser problema desta mensagem: segue para a próxima.
      // 401/403/429 persistente ou falha de rede: não adianta insistir nesta execução.
      if (!(err instanceof TelegramError) || err.status !== 400) break;
    }
  }

  // Excedente: em vez de inundar o chat, envia um resumo e marca como notificados.
  const excedente = totalPendentes - pendentes.length;
  if (!erroTelegram && excedente > 0 && Date.now() - inicio < ORCAMENTO_MS) {
    try {
      await sendTelegramMessage(
        `➕ <b>Mais ${excedente} concurso(s)</b> correspondem às suas regras.\nConfira todos no painel.`,
        baseUrl ? editalButton(baseUrl, "📋 Abrir painel") : undefined,
      );
      const restantes = await Concurso.find(filtroPendente, { _id: 1 })
        .sort({ createdAt: 1 })
        .lean();
      await Concurso.updateMany(
        { _id: { $in: restantes.map((r) => r._id) }, notifiedAt: null },
        { $set: { notifiedAt: new Date() } },
      );
    } catch (err) {
      erroTelegram = mensagemErro(err);
    }
  }

  const aindaPendentes = await Concurso.countDocuments(filtroPendente);
  return { notificados, pendentes: aindaPendentes, erroTelegram };
}

export async function runMonitor(
  trigger: "cron" | "manual",
  opts: { baseUrl?: string } = {},
): Promise<MonitorSummary> {
  const inicio = Date.now();
  await connectDB();
  const run = await MonitorRun.create({ trigger, startedAt: new Date(inicio) });

  try {
    const rules = await AlertRule.find({ ativo: true }).lean();
    let providers: ProviderSummary[] = [];
    let novos = 0;
    let correspondencias = 0;

    if (rules.length > 0) {
      const coletas = await coletar(rules);
      providers = coletas.map((c) => c.resumo);

      // Salva por provider para contar os novos de cada um.
      const todosNovos: Types.ObjectId[] = [];
      for (const coleta of coletas) {
        const ids = await salvarNovos(coleta.itens);
        coleta.resumo.novos = ids.length;
        todosNovos.push(...ids);
      }
      novos = todosNovos.length;
      correspondencias = await aplicarRegras(todosNovos, rules);
    }

    const envio = await notificarPendentes(inicio, opts.baseUrl);
    const resumo: MonitorSummary = {
      runId: String(run._id),
      trigger,
      regrasAtivas: rules.length,
      providers,
      novos,
      correspondencias,
      notificados: envio.notificados,
      pendentes: envio.pendentes,
      erroTelegram: envio.erroTelegram,
      telegramConfigurado: isTelegramConfigured(),
      duracaoMs: Date.now() - inicio,
    };

    await MonitorRun.updateOne(
      { _id: run._id },
      {
        $set: {
          finishedAt: new Date(),
          regrasAtivas: resumo.regrasAtivas,
          providers,
          novos,
          correspondencias,
          notificados: envio.notificados,
          pendentes: envio.pendentes,
          erro: envio.erroTelegram ? `Telegram: ${envio.erroTelegram}` : undefined,
        },
      },
    );
    return resumo;
  } catch (err) {
    await MonitorRun.updateOne(
      { _id: run._id },
      { $set: { finishedAt: new Date(), erro: mensagemErro(err) } },
    ).catch(() => {});
    throw err;
  }
}
