"use client";

import { useCallback, useState } from "react";
import { PencilIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { RuleDTO } from "@/lib/queries";
import { RuleForm } from "./rule-form";

export function RuleDialog({ rule }: { rule?: RuleDTO }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {rule ? (
        <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Editar ${rule.nome}`} />}>
          <PencilIcon />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <PlusIcon /> Nova regra
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{rule ? "Editar regra" : "Nova regra de alerta"}</DialogTitle>
          <DialogDescription>
            Um concurso dispara alerta quando está em uma das UFs ou municípios escolhidos, contém ao menos
            uma palavra-chave e nenhum termo de exclusão. Campos vazios não filtram.
          </DialogDescription>
        </DialogHeader>
        {/* Remonta a cada abertura para descartar estado anterior */}
        {open && <RuleForm rule={rule} onDone={close} />}
      </DialogContent>
    </Dialog>
  );
}
