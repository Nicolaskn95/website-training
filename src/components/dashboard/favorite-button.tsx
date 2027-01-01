"use client";

import { useOptimistic, useTransition } from "react";
import { StarIcon } from "lucide-react";
import { toast } from "sonner";
import { toggleFavorite } from "@/app/actions/concursos";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FavoriteButton({ id, isFavorite }: { id: string; isFavorite: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(isFavorite);
  const [, startTransition] = useTransition();

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-pressed={optimistic}
      aria-label={optimistic ? "Remover dos favoritos" : "Adicionar aos favoritos"}
      onClick={() =>
        startTransition(async () => {
          setOptimistic(!optimistic);
          const res = await toggleFavorite(id, !optimistic);
          if (!res.ok) toast.error(res.message ?? "Não foi possível atualizar o favorito.");
        })
      }
    >
      <StarIcon className={cn(optimistic && "fill-amber-400 text-amber-500")} />
    </Button>
  );
}
