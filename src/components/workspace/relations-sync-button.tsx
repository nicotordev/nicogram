"use client";

import { syncWorkspaceRelationsAction } from "@/actions/workspace-relations";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { RefreshCwIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

type Props = {
  workspaceId: string;
  disabled?: boolean;
  disabledReason?: string;
};

export function RelationsSyncButton({
  workspaceId,
  disabled,
  disabledReason,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleSync() {
    if (disabled) {
      if (disabledReason) toast.error(disabledReason);
      return;
    }
    startTransition(async () => {
      const toastId = toast.loading(
        "Sincronizando listas completas (scroll + API, puede tardar 5–15 min)…",
      );
      const result = await syncWorkspaceRelationsAction(workspaceId);
      toast.dismiss(toastId);
      if (result.ok) {
        toast.success(
          `Listas actualizadas: ${result.followers} seguidores, ${result.following} seguidos`,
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
      variant="outline"
      size="sm"
      className="gap-2"
      disabled={pending || disabled}
      onClick={handleSync}
    >
      {pending ? (
        <Spinner className="size-4" />
      ) : (
        <RefreshCwIcon className="size-4" />
      )}
      Sincronizar listas
    </Button>
  );
}
