"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Loader2Icon, MapPinIcon, MinusCircleIcon, PlusCircleIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { deleteRule, toggleRule } from "@/app/actions/alertas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import type { RuleDTO } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { RuleDialog } from "./rule-dialog";

function Linha({ icon: Icon, label, children }: { icon: typeof MapPinIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label={label} />
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  );
}

export function RuleCard({ rule }: { rule: RuleDTO }) {
  const [ativo, setAtivoOptimistic] = useOptimistic(rule.ativo);
  const [, startToggle] = useTransition();
  const [excluindo, startDelete] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const semLocal = rule.ufs.length === 0 && rule.municipios.length === 0;

  return (
    <article className={cn("grid gap-3 rounded-xl border bg-card p-4", !ativo && "opacity-60")}>
      <div className="flex items-center gap-3">
        <Switch
          checked={ativo}
          aria-label={ativo ? `Pausar ${rule.nome}` : `Ativar ${rule.nome}`}
          onCheckedChange={(v) =>
            startToggle(async () => {
              setAtivoOptimistic(v);
              const res = await toggleRule(rule.id, v);
              if (res.ok) toast.success(res.message);
              else toast.error(res.message ?? "Falha ao atualizar.");
            })
          }
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{rule.nome}</h3>
          <Link href="/?alertas=1" className="text-xs text-muted-foreground hover:text-foreground">
            {rule.correspondencias} correspondência(s)
          </Link>
        </div>
        <RuleDialog rule={rule} />
        <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <DialogTrigger
            render={<Button variant="ghost" size="icon-sm" aria-label={`Excluir ${rule.nome}`} />}
          >
            <Trash2Icon />
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Excluir regra?</DialogTitle>
              <DialogDescription>
                A regra &quot;{rule.nome}&quot; será removida. Os concursos já encontrados continuam no painel.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>Cancelar</DialogClose>
              <Button
                variant="destructive"
                disabled={excluindo}
                onClick={() =>
                  startDelete(async () => {
                    const res = await deleteRule(rule.id);
                    if (res.ok) {
                      toast.success(res.message);
                      setConfirmOpen(false);
                    } else toast.error(res.message ?? "Falha ao excluir.");
                  })
                }
              >
                {excluindo && <Loader2Icon className="animate-spin" />}
                Excluir
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-2">
        <Linha icon={MapPinIcon} label="Locais">
          {semLocal && <span className="text-muted-foreground">Todo o Brasil</span>}
          {rule.ufs.map((uf) => (
            <Badge key={uf} variant="outline">
              {uf}
            </Badge>
          ))}
          {rule.municipios.map((m) => (
            <Badge key={m.codigoIbge} variant="secondary" title={`IBGE ${m.codigoIbge}`}>
              {m.nome}/{m.uf}
            </Badge>
          ))}
        </Linha>
        <Linha icon={PlusCircleIcon} label="Palavras-chave">
          {rule.includeKeywords.length === 0 ? (
            <span className="text-muted-foreground">Qualquer concurso</span>
          ) : (
            rule.includeKeywords.map((k) => (
              <Badge key={k} className="bg-primary/10 text-primary">
                {k}
              </Badge>
            ))
          )}
        </Linha>
        {rule.excludeKeywords.length > 0 && (
          <Linha icon={MinusCircleIcon} label="Exclusões">
            {rule.excludeKeywords.map((k) => (
              <Badge key={k} variant="destructive">
                {k}
              </Badge>
            ))}
          </Linha>
        )}
      </div>
    </article>
  );
}
