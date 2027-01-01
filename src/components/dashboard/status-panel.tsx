import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import Link from "next/link";
import { AlertTriangleIcon, CheckCircle2Icon, XCircleIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { FONTE_LABEL, formatDateTime, formatRelative } from "@/lib/format";
import { getStatus, type StatusDTO } from "@/lib/queries";
import { DbError } from "@/components/db-error";
import { MonitorActions } from "./monitor-actions";

function Stat({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = (
    <>
      <div className="text-2xl font-semibold tabular-nums">{value.toLocaleString("pt-BR")}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </>
  );
  return href ? (
    <Link href={href} className="rounded-lg p-2 transition-colors hover:bg-muted">
      {body}
    </Link>
  ) : (
    <div className="p-2">{body}</div>
  );
}

export async function StatusPanel() {
  await connection();
  let s: StatusDTO;
  try {
    s = await getStatus();
  } catch (err) {
    unstable_rethrow(err);
    console.error("[status]", err);
    return <DbError error={err} />;
  }
  const u = s.ultima;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Status</CardTitle>
        <CardDescription>
          {u?.finishedAt ? (
            <span title={formatDateTime(u.finishedAt)}>
              Última coleta {formatRelative(u.finishedAt)} ({u.trigger === "cron" ? "agendada" : "manual"})
            </span>
          ) : (
            "Nenhuma coleta realizada ainda."
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="-m-2 grid grid-cols-2 gap-1">
          <Stat label="concursos no banco" value={s.total} />
          <Stat label="novos em 24h" value={s.novos24h} href="/?periodo=24h" />
          <Stat label="casaram com alertas" value={s.alertas} href="/?alertas=1" />
          <Stat label="favoritos" value={s.favoritos} href="/?favoritos=1" />
        </div>

        {u && (
          <>
            <Separator />
            <ul className="grid gap-2 text-sm">
              {u.providers.map((p) => (
                <li key={p.nome} className="flex items-start gap-2">
                  {p.ok ? (
                    <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
                  )}
                  <div className="min-w-0">
                    <div className="font-medium">{FONTE_LABEL[p.nome] ?? p.nome}</div>
                    <div className="text-xs break-words text-muted-foreground">
                      {p.ok ? `${p.coletados} coletados · ${p.novos} novos` : p.erro}
                    </div>
                  </div>
                </li>
              ))}
              <li className="text-xs text-muted-foreground">
                {s.telegramConfigurado ? (
                  <>
                    {u.notificados} alerta(s) enviado(s)
                    {u.pendentes > 0 && ` · ${u.pendentes} pendente(s)`}
                  </>
                ) : (
                  "Telegram não configurado: correspondências só no painel."
                )}
              </li>
            </ul>
            {u.erro && (
              <p className="flex gap-2 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">
                <AlertTriangleIcon className="size-4 shrink-0" />
                <span className="break-words">{u.erro}</span>
              </p>
            )}
          </>
        )}

        <Separator />
        <p className="text-sm">
          <Link href="/alertas" className="font-medium text-primary hover:underline">
            {s.regrasAtivas} de {s.regrasTotal} regra(s) ativa(s)
          </Link>
        </p>
        <MonitorActions telegramConfigurado={s.telegramConfigurado} />
      </CardContent>
    </Card>
  );
}
