"use client";

import { useActionState } from "react";
import { LockKeyholeIcon, Loader2Icon } from "lucide-react";
import { login } from "@/app/actions/auth";
import { initialActionState } from "@/app/actions/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, initialActionState);
  const erro = state.errors?.senha?.[0] ?? state.message;

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <div className="grid gap-2">
        <Label htmlFor="senha">Senha</Label>
        <Input
          id="senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          aria-invalid={!!erro}
          aria-describedby={erro ? "senha-erro" : undefined}
        />
        {erro && (
          <p id="senha-erro" className="text-sm text-destructive">
            {erro}
          </p>
        )}
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? <Loader2Icon className="animate-spin" /> : <LockKeyholeIcon />}
        Entrar
      </Button>
    </form>
  );
}
