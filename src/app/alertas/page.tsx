import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BellOffIcon } from "lucide-react";
import { RuleCard } from "@/components/alertas/rule-card";
import { RuleDialog } from "@/components/alertas/rule-dialog";
import { DbError } from "@/components/db-error";
import { Skeleton } from "@/components/ui/skeleton";
import { getRules, type RuleDTO } from "@/lib/queries";

export const metadata: Metadata = { title: "Alertas" };

async function RuleList() {
  await connection();
  let regras: RuleDTO[];
  try {
    regras = await getRules();
  } catch (err) {
    unstable_rethrow(err);
    console.error("[alertas]", err);
    return <DbError error={err} />;
  }

  if (regras.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center">
        <BellOffIcon className="size-8 text-muted-foreground" />
        <p className="font-medium">Nenhuma regra cadastrada</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Crie uma regra para começar a coletar concursos. As UFs e municípios das regras ativas definem o que
          é buscado em cada execução.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {regras.map((r) => (
        <RuleCard key={r.id} rule={r} />
      ))}
    </div>
  );
}

export default function AlertasPage() {
  return (
    <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Regras de alerta</h1>
          <p className="text-sm text-muted-foreground">
            Defina UFs, municípios (IBGE) e palavras-chave. Concursos novos que casarem com uma regra ativa
            aparecem em &quot;Meus alertas&quot; no painel (e no Telegram, se estiver configurado).
          </p>
        </div>
        <RuleDialog />
      </div>
      <Suspense
        fallback={
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-36 rounded-xl" />
            <Skeleton className="h-36 rounded-xl" />
          </div>
        }
      >
        <RuleList />
      </Suspense>
    </main>
  );
}
