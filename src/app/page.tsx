import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, InboxIcon } from "lucide-react";
import { DbError } from "@/components/db-error";
import { ConcursoCard } from "@/components/dashboard/concurso-card";
import { FiltrosBar, hrefWith } from "@/components/dashboard/filtros";
import { StatusPanel } from "@/components/dashboard/status-panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getConcursos, parseFiltros, type Filtros } from "@/lib/queries";

/** A ação "Executar coleta agora" roda nesta rota. */
export const maxDuration = 60;

type SP = PageProps<"/">["searchParams"];

async function FiltrosSection({ searchParams }: { searchParams: SP }) {
  return <FiltrosBar filtros={parseFiltros(await searchParams)} />;
}

async function Feed({ searchParams }: { searchParams: SP }) {
  const filtros = parseFiltros(await searchParams);
  await connection();
  let dados: Awaited<ReturnType<typeof getConcursos>>;
  try {
    dados = await getConcursos(filtros);
  } catch (err) {
    unstable_rethrow(err);
    console.error("[feed]", err);
    return <DbError error={err} />;
  }

  if (dados.itens.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center">
        <InboxIcon className="size-8 text-muted-foreground" />
        <p className="font-medium">Nenhum concurso encontrado</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Ajuste os filtros ou execute uma coleta. A coleta usa as UFs e municípios das{" "}
          <Link href="/alertas" className="text-primary hover:underline">
            regras de alerta
          </Link>{" "}
          ativas.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">
        {dados.total.toLocaleString("pt-BR")} resultado(s)
        {dados.paginas > 1 && ` · página ${filtros.page} de ${dados.paginas}`}
      </p>
      {dados.itens.map((c) => (
        <ConcursoCard key={c.id} c={c} />
      ))}
      {dados.paginas > 1 && <Paginacao filtros={filtros} paginas={dados.paginas} />}
    </div>
  );
}

function Paginacao({ filtros, paginas }: { filtros: Filtros; paginas: number }) {
  const { page } = filtros;
  return (
    <nav className="flex items-center justify-between pt-2" aria-label="Paginação">
      {page > 1 ? (
        <Button variant="outline" nativeButton={false} render={<Link href={hrefWith(filtros, { page: page - 1 })} />}>
          <ChevronLeftIcon /> Anterior
        </Button>
      ) : (
        <span />
      )}
      {page < paginas && (
        <Button variant="outline" nativeButton={false} render={<Link href={hrefWith(filtros, { page: page + 1 })} />}>
          Próxima <ChevronRightIcon />
        </Button>
      )}
    </nav>
  );
}

function FeedSkeleton() {
  return (
    <div className="grid gap-3">
      <Skeleton className="h-4 w-32" />
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-32 rounded-xl" />
      ))}
    </div>
  );
}

export default function DashboardPage({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Concursos encontrados</h1>
        <p className="text-sm text-muted-foreground">
          Coletados do PCI Concursos e dos diários oficiais (Querido Diário).
        </p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_300px]">
        <section className="grid min-w-0 gap-4" aria-label="Feed de concursos">
          <Suspense fallback={<Skeleton className="h-28 rounded-xl" />}>
            <FiltrosSection searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={<FeedSkeleton />}>
            <Feed searchParams={searchParams} />
          </Suspense>
        </section>
        <aside className="lg:sticky lg:top-20">
          <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
            <StatusPanel />
          </Suspense>
        </aside>
      </div>
    </main>
  );
}
