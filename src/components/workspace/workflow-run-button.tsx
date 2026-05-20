"use client";

import { runWorkflowAction } from "@/actions/workspace-workflows";
import { Button } from "@/components/ui/button";
import { Loader2Icon, PlayIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import type { InstagramWorkflowStatus } from "../../../generated/prisma";

type Props = {
  workspaceId: string;
  workflowId: string;
  status: InstagramWorkflowStatus;
  accountActive: boolean;
};

const RUNNABLE = new Set<InstagramWorkflowStatus>([
  "READY",
  "PAUSED",
  "COMPLETED",
  "FAILED",
]);

export function WorkflowRunButton({
  workspaceId,
  workflowId,
  status,
  accountActive,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const canRun = accountActive && RUNNABLE.has(status) && status !== "RUNNING";

  function handleRun() {
    startTransition(async () => {
      const result = await runWorkflowAction(workspaceId, workflowId);
      if (result.ok) {
        toast.success(
          "Workflow en cola. El worker lo ejecutará cuando haya cupo horario.",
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
      size="sm"
      variant="outline"
      className="gap-1.5"
      disabled={!canRun || isPending}
      onClick={handleRun}
      title={
        !accountActive
          ? "La cuenta debe estar activa"
          : status === "RUNNING"
            ? "En ejecución"
            : !RUNNABLE.has(status)
              ? "No se puede ejecutar en este estado"
              : undefined
      }
    >
      {isPending ? (
        <Loader2Icon className="size-4 animate-spin" />
      ) : (
        <PlayIcon className="size-4" />
      )}
      Ejecutar
    </Button>
  );
}
