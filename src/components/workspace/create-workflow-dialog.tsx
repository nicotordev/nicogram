"use client";

import { createWorkflowAction } from "@/actions/workspace-workflows";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_WORKFLOW_CONFIG,
  type WorkflowTemplate,
} from "@/lib/instagram-workflows";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type Props = {
  workspaceId: string;
  template: WorkflowTemplate;
  targetCount?: number;
  disabled?: boolean;
  disabledReason?: string;
};

export function CreateWorkflowDialog({
  workspaceId,
  template,
  targetCount,
  disabled,
  disabledReason,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skipVerified, setSkipVerified] = useState(
    DEFAULT_WORKFLOW_CONFIG.skipVerified,
  );
  const [isPending, startTransition] = useTransition();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setError(null);
      }}
    >
      <DialogTrigger
        render={
          <Button
            size="sm"
            className="gap-1.5"
            disabled={disabled || !template.available}
            title={disabled ? disabledReason : undefined}
          >
            <PlusIcon className="size-4" />
            Crear workflow
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle>{template.title}</DialogTitle>
          <DialogDescription>
            {template.description}
            {targetCount != null && targetCount > 0 ? (
              <> · ~{targetCount.toLocaleString("es")} cuentas en audiencia</>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <form
          className="grid gap-4"
          action={(formData) => {
            setError(null);
            formData.set("type", template.type);
            if (skipVerified) formData.set("skipVerified", "on");
            startTransition(async () => {
              const result = await createWorkflowAction(workspaceId, formData);
              if (result.ok) {
                toast.success("Workflow creado");
                setOpen(false);
                router.refresh();
              } else {
                setError(result.error);
                toast.error(result.error);
              }
            });
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor={`wf-name-${template.type}`}>Nombre</Label>
            <Input
              id={`wf-name-${template.type}`}
              name="name"
              defaultValue={template.defaultName}
              required
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor={`wf-max-${template.type}`}>
                Máx. por ejecución
              </Label>
              <Input
                id={`wf-max-${template.type}`}
                name="maxPerRun"
                type="number"
                min={1}
                max={200}
                defaultValue={DEFAULT_WORKFLOW_CONFIG.maxPerRun}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`wf-delay-${template.type}`}>
                Pausa (segundos)
              </Label>
              <Input
                id={`wf-delay-${template.type}`}
                name="delaySec"
                type="number"
                min={1}
                max={60}
                defaultValue={DEFAULT_WORKFLOW_CONFIG.delayMs / 1000}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              checked={skipVerified}
              onCheckedChange={(v) => setSkipVerified(v === true)}
            />
            Omitir cuentas verificadas
          </label>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="submit" disabled={isPending} className="gap-2">
              {isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              Guardar workflow
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
