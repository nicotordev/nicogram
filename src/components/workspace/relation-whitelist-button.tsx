"use client";

import { setRelationWhitelistedAction } from "@/actions/workspace-relations";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ShieldCheckIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

type Props = {
  workspaceId: string;
  relationId: string;
  username: string;
  whitelisted: boolean;
};

export function RelationWhitelistButton({
  workspaceId,
  relationId,
  username,
  whitelisted,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const result = await setRelationWhitelistedAction(
        workspaceId,
        relationId,
        !whitelisted,
      );
      if (result.ok) {
        toast.success(
          result.whitelisted
            ? `@${username} añadido a la lista blanca`
            : `@${username} quitado de la lista blanca`,
        );
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      disabled={pending}
      onClick={toggle}
      className={cn(
        "shrink-0 rounded-full",
        whitelisted
          ? "text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
          : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-50",
      )}
      aria-label={
        whitelisted
          ? `Quitar @${username} de la lista blanca`
          : `Proteger @${username} en la lista blanca`
      }
      aria-pressed={whitelisted}
      title={
        whitelisted
          ? "Protegido en sync — no se elimina automáticamente"
          : "Añadir a lista blanca (no se elimina al sincronizar)"
      }
    >
      <ShieldCheckIcon
        className={cn("size-4", whitelisted && "fill-current")}
      />
    </Button>
  );
}
