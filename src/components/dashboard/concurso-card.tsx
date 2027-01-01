import {
  BanknoteIcon,
  BriefcaseIcon,
  CalendarClockIcon,
  ExternalLinkIcon,
  GraduationCapIcon,
  MapPinIcon,
  TagIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { daysUntil, FONTE_LABEL, formatDate, formatRelative } from "@/lib/format";
import type { ConcursoDTO } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { FavoriteButton } from "./favorite-button";

const STATUS_STYLE: Record<ConcursoDTO["status"], { label: string; className: string }> = {
  aberto: { label: "Aberto", className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  previsto: { label: "Previsto", className: "bg-sky-500/10 text-sky-700 dark:text-sky-400" },
  encerrado: { label: "Encerrado", className: "bg-muted text-muted-foreground" },
};

function Prazo({ iso }: { iso: string }) {
  const dias = daysUntil(iso);
  const urgente = dias >= 0 && dias <= 7;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1",
        urgente && "font-medium text-amber-700 dark:text-amber-400",
      )}
    >
      <CalendarClockIcon className="size-3.5" />
      Inscrições até {formatDate(iso)}
      {urgente && ` (${dias === 0 ? "hoje" : dias === 1 ? "amanhã" : `${dias} dias`})`}
    </span>
  );
}

export function ConcursoCard({ c }: { c: ConcursoDTO }) {
  const status = STATUS_STYLE[c.status];
  const local = [c.municipio, c.uf].filter(Boolean).join(" / ");

  return (
    <article
      className={cn(
        "group grid gap-2 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40",
        c.status === "encerrado" && "opacity-70",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <Badge className={status.className}>{status.label}</Badge>
            {c.uf && <Badge variant="outline">{c.uf}</Badge>}
            <Badge variant="secondary">{FONTE_LABEL[c.fonte] ?? c.fonte}</Badge>
            <span className="text-xs text-muted-foreground" title={c.createdAt}>
              · encontrado {formatRelative(c.createdAt)}
            </span>
          </div>
          <h3 className="font-semibold leading-snug">{c.orgao}</h3>
          <p className="text-sm text-muted-foreground">{c.titulo}</p>
        </div>
        <FavoriteButton id={c.id} isFavorite={c.isFavorite} />
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {local && (
          <span className="inline-flex items-center gap-1">
            <MapPinIcon className="size-3.5" />
            {local}
          </span>
        )}
        {(c.vagas || c.salario) && (
          <span className="inline-flex items-center gap-1">
            <BanknoteIcon className="size-3.5" />
            {[c.vagas ? `${c.vagas} vaga${c.vagas > 1 ? "s" : ""}` : null, c.salario].filter(Boolean).join(" · ")}
          </span>
        )}
        {c.cargos && (
          <span className="inline-flex items-center gap-1">
            <BriefcaseIcon className="size-3.5" />
            {c.cargos}
          </span>
        )}
        {c.escolaridade && (
          <span className="inline-flex items-center gap-1">
            <GraduationCapIcon className="size-3.5" />
            {c.escolaridade}
          </span>
        )}
        {c.banca && <span>Banca: {c.banca}</span>}
        {c.prazoInscricao && <Prazo iso={c.prazoInscricao} />}
      </div>

      {c.resumo && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer select-none hover:text-foreground">Trecho do diário oficial</summary>
          <p className="mt-1 line-clamp-6 whitespace-pre-line">{c.resumo}</p>
        </details>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {c.matchedRules.map((r) => (
          <Badge key={r} variant="outline" className="border-primary/40 text-primary">
            <TagIcon /> {r}
          </Badge>
        ))}
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          nativeButton={false}
          render={<a href={c.url} target="_blank" rel="noopener noreferrer" />}
        >
          {c.fonte === "querido-diario" ? "Abrir diário" : "Ver edital"}
          <ExternalLinkIcon />
        </Button>
      </div>
    </article>
  );
}
