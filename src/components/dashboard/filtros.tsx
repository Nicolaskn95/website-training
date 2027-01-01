import Form from "next/form";
import Link from "next/link";
import { SearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Filtros } from "@/lib/queries";
import { FONTE_LABEL } from "@/lib/format";
import { UFS } from "@/lib/ufs";
import { cn } from "@/lib/utils";

type Patch = Partial<Record<keyof Filtros, string | boolean | number | undefined>>;

export function hrefWith(f: Filtros, patch: Patch = {}): string {
  const merged: Patch = { ...f, page: undefined, ...patch };
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) {
    if (v === undefined || v === false || v === "" || (k === "page" && v === 1)) continue;
    sp.set(k, v === true ? "1" : String(v));
  }
  const qs = sp.toString();
  return qs ? `/?${qs}` : "/";
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex h-7 items-center rounded-full border px-3 text-xs font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

function Grupo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function FiltrosBar({ filtros: f }: { filtros: Filtros }) {
  const temFiltro = hrefWith(f) !== "/";
  return (
    <div className="grid gap-3 rounded-xl border bg-card p-3">
      <Form action="/" className="flex flex-wrap gap-2" scroll={false}>
        {/* Mantém os chips ativos ao buscar */}
        {f.fonte && <input type="hidden" name="fonte" value={f.fonte} />}
        {f.status && <input type="hidden" name="status" value={f.status} />}
        {f.periodo && <input type="hidden" name="periodo" value={f.periodo} />}
        {f.favoritos && <input type="hidden" name="favoritos" value="1" />}
        {f.alertas && <input type="hidden" name="alertas" value="1" />}
        <div className="relative min-w-48 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={f.q}
            placeholder="Buscar órgão, cargo, município…"
            className="pl-8"
            aria-label="Buscar"
          />
        </div>
        <select
          name="uf"
          defaultValue={f.uf ?? ""}
          aria-label="UF"
          className="h-8 rounded-lg border border-input bg-background px-2 text-sm dark:bg-input/30"
        >
          <option value="">Todas as UFs</option>
          {UFS.map((u) => (
            <option key={u.sigla} value={u.sigla}>
              {u.sigla} — {u.nome}
            </option>
          ))}
        </select>
        <Button type="submit">Filtrar</Button>
        {temFiltro && (
          <Button variant="ghost" render={<Link href="/" scroll={false} />} nativeButton={false}>
            <XIcon /> Limpar
          </Button>
        )}
      </Form>

      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Grupo label="Exibir">
          <Chip href={hrefWith(f, { alertas: !f.alertas })} active={f.alertas}>
            Meus alertas
          </Chip>
          <Chip href={hrefWith(f, { favoritos: !f.favoritos })} active={f.favoritos}>
            ★ Favoritos
          </Chip>
        </Grupo>
        <Grupo label="Status">
          {(["aberto", "previsto", "encerrado"] as const).map((s) => (
            <Chip key={s} href={hrefWith(f, { status: f.status === s ? undefined : s })} active={f.status === s}>
              {s === "aberto" ? "Abertos" : s === "previsto" ? "Previstos" : "Encerrados"}
            </Chip>
          ))}
        </Grupo>
        <Grupo label="Fonte">
          {Object.entries(FONTE_LABEL).map(([valor, label]) => (
            <Chip
              key={valor}
              href={hrefWith(f, { fonte: f.fonte === valor ? undefined : valor })}
              active={f.fonte === valor}
            >
              {label}
            </Chip>
          ))}
        </Grupo>
        <Grupo label="Encontrados em">
          {(["24h", "7d", "30d"] as const).map((p) => (
            <Chip key={p} href={hrefWith(f, { periodo: f.periodo === p ? undefined : p })} active={f.periodo === p}>
              {p}
            </Chip>
          ))}
        </Grupo>
      </div>
    </div>
  );
}
