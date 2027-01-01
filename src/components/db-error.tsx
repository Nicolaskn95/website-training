import { DatabaseZapIcon } from "lucide-react";

export function DbError({ error }: { error: unknown }) {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <DatabaseZapIcon className="size-5 shrink-0 text-destructive" />
      <div className="min-w-0">
        <p className="font-medium text-destructive">Não foi possível carregar os dados</p>
        <p className="mt-1 break-words whitespace-pre-line text-muted-foreground">{msg}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          Confira <code>MONGODB_URI</code> e as demais variáveis em <code>.env.local</code>.
        </p>
      </div>
    </div>
  );
}
