"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { createRule, updateRule } from "@/app/actions/alertas";
import { initialActionState, type ActionState } from "@/app/actions/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { RuleDTO } from "@/lib/queries";
import { REGIOES, UFS } from "@/lib/ufs";
import { cn } from "@/lib/utils";

const REGIAO_LABEL = {
  norte: "Norte",
  nordeste: "Nordeste",
  centrooeste: "Centro-Oeste",
  sudeste: "Sudeste",
  sul: "Sul",
} as const;

function FieldError({ id, messages }: { id: string; messages?: string[] }) {
  if (!messages?.length) return null;
  return (
    <p id={id} className="text-xs text-destructive">
      {messages.join(" ")}
    </p>
  );
}

export function RuleForm({ rule, onDone }: { rule?: RuleDTO; onDone?: () => void }) {
  const action = rule ? updateRule.bind(null, rule.id) : createRule;
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, initialActionState);
  const [, startTransition] = useTransition();
  const [ativo, setAtivo] = useState(rule?.ativo ?? true);
  const [ufs, setUfs] = useState<Set<string>>(new Set(rule?.ufs ?? []));
  const handled = useRef<ActionState>(initialActionState);

  useEffect(() => {
    if (state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Salvo.");
      onDone?.();
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state, onDone]);

  function toggleUf(sigla: string) {
    setUfs((prev) => {
      const next = new Set(prev);
      if (next.has(sigla)) next.delete(sigla);
      else next.add(sigla);
      return next;
    });
  }

  function toggleRegiao(regiao: string) {
    const siglas: string[] = UFS.filter((u) => u.regiao === regiao).map((u) => u.sigla);
    setUfs((prev) => {
      const todas = siglas.every((s) => prev.has(s));
      const next = new Set(prev);
      for (const s of siglas) {
        if (todas) next.delete(s);
        else next.add(s);
      }
      return next;
    });
  }

  const e = state.errors ?? {};

  return (
    <form
      // Submissão manual: evita que o React limpe o formulário quando há erro de validação.
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className="grid gap-4"
    >
      <div className="grid gap-1.5">
        <Label htmlFor="nome">Nome</Label>
        <Input
          id="nome"
          name="nome"
          defaultValue={rule?.nome}
          placeholder="Ex.: TI em São Paulo"
          maxLength={80}
          aria-invalid={!!e.nome}
          aria-describedby="nome-erro"
          required
        />
        <FieldError id="nome-erro" messages={e.nome} />
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">UFs</legend>
        <div className="flex flex-wrap gap-1">
          {REGIOES.map((r) => (
            <Button key={r} type="button" variant="outline" size="xs" onClick={() => toggleRegiao(r)}>
              {REGIAO_LABEL[r]}
            </Button>
          ))}
          {ufs.size > 0 && (
            <Button type="button" variant="ghost" size="xs" onClick={() => setUfs(new Set())}>
              Limpar
            </Button>
          )}
        </div>
        <div className="grid grid-cols-7 gap-1 sm:grid-cols-9">
          {UFS.map((u) => (
            <label key={u.sigla} title={u.nome} className="cursor-pointer">
              <input
                type="checkbox"
                name="ufs"
                value={u.sigla}
                checked={ufs.has(u.sigla)}
                onChange={() => toggleUf(u.sigla)}
                className="peer sr-only"
              />
              <span className="flex h-7 items-center justify-center rounded-md border text-xs font-medium text-muted-foreground transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 hover:bg-muted">
                {u.sigla}
              </span>
            </label>
          ))}
        </div>
        <FieldError id="ufs-erro" messages={e.ufs} />
      </fieldset>

      <div className="grid gap-1.5">
        <Label htmlFor="codigosIbge">Municípios (códigos IBGE)</Label>
        <Textarea
          id="codigosIbge"
          name="codigosIbge"
          defaultValue={rule?.codigosIbge.join(", ")}
          placeholder="3550308, 3509502"
          rows={2}
          aria-invalid={!!e.codigosIbge}
          aria-describedby="ibge-ajuda ibge-erro"
        />
        <p id="ibge-ajuda" className="text-xs text-muted-foreground">
          Separados por vírgula. Habilitam a busca nos diários oficiais (Querido Diário). Consulte em{" "}
          <a
            href="https://www.ibge.gov.br/explica/codigos-dos-municipios.php"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            ibge.gov.br
          </a>
          .
        </p>
        <FieldError id="ibge-erro" messages={e.codigosIbge} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="includeKeywords">Palavras-chave (qualquer uma)</Label>
          <Textarea
            id="includeKeywords"
            name="includeKeywords"
            defaultValue={rule?.includeKeywords.join(", ")}
            placeholder="analista, tecnologia da informação"
            rows={2}
            aria-invalid={!!e.includeKeywords}
            aria-describedby="inc-erro"
          />
          <FieldError id="inc-erro" messages={e.includeKeywords} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="excludeKeywords">Excluir se contiver</Label>
          <Textarea
            id="excludeKeywords"
            name="excludeKeywords"
            defaultValue={rule?.excludeKeywords.join(", ")}
            placeholder="estágio, residência"
            rows={2}
            aria-invalid={!!e.excludeKeywords}
            aria-describedby="exc-erro"
          />
          <FieldError id="exc-erro" messages={e.excludeKeywords} />
        </div>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        A comparação ignora acentos e maiúsculas e respeita palavras inteiras (&quot;ti&quot; não casa com
        &quot;estatística&quot;).
      </p>

      <div className="flex items-center justify-between gap-4">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={ativo} onCheckedChange={setAtivo} aria-label="Regra ativa" />
          {ativo ? "Ativa" : "Pausada"}
          <input type="hidden" name="ativo" value={ativo ? "on" : ""} />
        </label>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" />}
          {rule ? "Salvar alterações" : "Criar regra"}
        </Button>
      </div>
      {state.ok === false && !state.message && Object.keys(e).length > 0 && (
        <p className={cn("text-xs text-destructive")}>Corrija os campos destacados.</p>
      )}
    </form>
  );
}
