"use client";

import { useState, useTransition } from "react";
import { Loader2Icon, PlayIcon, SendIcon } from "lucide-react";
import { toast } from "sonner";
import { runMonitorNow } from "@/app/actions/monitor";
import { Button } from "@/components/ui/button";

export function MonitorActions({ telegramConfigurado }: { telegramConfigurado: boolean }) {
  const [coletando, startColeta] = useTransition();
  const [testando, setTestando] = useState(false);

  function executar() {
    startColeta(async () => {
      const res = await runMonitorNow();
      if (!res.ok) {
        toast.error("Falha na coleta", { description: res.message });
        return;
      }
      const r = res.resumo;
      if (r.regrasAtivas === 0) {
        toast.warning("Nenhuma regra ativa", { description: "Crie ou ative uma regra em Alertas." });
        return;
      }
      const falhas = r.providers.filter((p) => !p.ok);
      const descricao = [
        `${r.novos} novo(s), ${r.correspondencias} correspondência(s)` +
          (r.telegramConfigurado ? `, ${r.notificados} alerta(s) enviado(s).` : "."),
        ...falhas.map((p) => `${p.nome}: ${p.erro}`),
        r.erroTelegram ? `Telegram: ${r.erroTelegram}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      (falhas.length || r.erroTelegram ? toast.warning : toast.success)("Coleta concluída", {
        description: descricao,
      });
    });
  }

  async function testarTelegram() {
    setTestando(true);
    try {
      const res = await fetch("/api/test-telegram", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (data.ok) toast.success("Mensagem de teste enviada ao Telegram.");
      else toast.error("Falha no Telegram", { description: data.error ?? `HTTP ${res.status}` });
    } catch {
      toast.error("Falha no Telegram", { description: "Erro de rede." });
    } finally {
      setTestando(false);
    }
  }

  return (
    <div className="grid gap-2">
      <Button onClick={executar} disabled={coletando}>
        {coletando ? <Loader2Icon className="animate-spin" /> : <PlayIcon />}
        {coletando ? "Coletando…" : "Executar coleta agora"}
      </Button>
      {telegramConfigurado && (
        <Button variant="outline" onClick={testarTelegram} disabled={testando}>
          {testando ? <Loader2Icon className="animate-spin" /> : <SendIcon />}
          Testar Telegram
        </Button>
      )}
    </div>
  );
}
