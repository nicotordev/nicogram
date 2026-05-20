import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreateWorkflowDialog } from "@/components/workspace/create-workflow-dialog";
import { WorkflowDeleteButton } from "@/components/workspace/workflow-delete-button";
import { WorkflowRunButton } from "@/components/workspace/workflow-run-button";
import {
  formatWorkflowConfigSummary,
  WORKFLOW_STATUS_LABEL,
  WORKFLOW_TEMPLATES,
  WORKFLOW_TYPE_LABEL,
  type WorkflowTemplate,
} from "@/lib/instagram-workflows";
import type { WorkspaceWorkflow } from "@/lib/workspace-workflows";
import { UserMinusIcon, UsersIcon, WorkflowIcon } from "lucide-react";

const TEMPLATE_ICONS = {
  rockstars: UserMinusIcon,
  following: UsersIcon,
  followers: UsersIcon,
} as const;

function statusVariant(
  status: WorkspaceWorkflow["status"],
): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "READY":
      return "secondary";
    case "RUNNING":
      return "default";
    case "FAILED":
    case "CANCELLED":
      return "destructive";
    default:
      return "outline";
  }
}

type AudienceCounts = {
  followers: number;
  following: number;
  fans: number;
  rockstars: number;
};

function countForTemplate(
  template: WorkflowTemplate,
  counts: AudienceCounts,
): number | undefined {
  if (!template.audienceCountKey) return undefined;
  return counts[template.audienceCountKey];
}

type TemplatesProps = {
  workspaceId: string;
  canCreate: boolean;
  disabledReason?: string;
  audienceCounts: AudienceCounts;
};

export function WorkflowTemplates({
  workspaceId,
  canCreate,
  disabledReason,
  audienceCounts,
}: TemplatesProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {WORKFLOW_TEMPLATES.map((template) => {
        const Icon = TEMPLATE_ICONS[template.icon];
        const targetCount = countForTemplate(template, audienceCounts);

        return (
          <Card key={template.type} className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <CardTitle className="text-base">{template.title}</CardTitle>
                  <CardDescription className="mt-1">
                    {template.description}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="mt-auto flex items-center justify-between gap-3 pt-0">
              {targetCount != null ? (
                <p className="text-xs text-muted-foreground">
                  ~{targetCount.toLocaleString("es")} cuentas
                </p>
              ) : (
                <span />
              )}
              <CreateWorkflowDialog
                workspaceId={workspaceId}
                template={template}
                targetCount={targetCount}
                disabled={!canCreate}
                disabledReason={disabledReason}
              />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

type ListProps = {
  workspaceId: string;
  workflows: WorkspaceWorkflow[];
  accountActive: boolean;
};

export function WorkflowList({
  workspaceId,
  workflows,
  accountActive,
}: ListProps) {
  if (workflows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-14 text-center">
        <WorkflowIcon className="size-10 text-muted-foreground" />
        <div>
          <p className="font-medium">Sin workflows todavía</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Elige una plantilla arriba para crear tu primera automatización.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {workflows.map((workflow) => (
        <li
          key={workflow.id}
          className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">{workflow.name}</p>
              <Badge variant="outline" className="font-normal">
                {WORKFLOW_TYPE_LABEL[workflow.type]}
              </Badge>
              <Badge variant={statusVariant(workflow.status)}>
                {WORKFLOW_STATUS_LABEL[workflow.status]}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {formatWorkflowConfigSummary(workflow.config)}
            </p>
            <p className="text-xs text-muted-foreground">
              Creado{" "}
              {workflow.createdAt.toLocaleString("es", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
              {workflow.lastRunAt
                ? ` · última ejecución ${workflow.lastRunAt.toLocaleString("es", { dateStyle: "short", timeStyle: "short" })}`
                : null}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <WorkflowRunButton
              workspaceId={workspaceId}
              workflowId={workflow.id}
              status={workflow.status}
              accountActive={accountActive}
            />
            <WorkflowDeleteButton
              workspaceId={workspaceId}
              workflowId={workflow.id}
              workflowName={workflow.name}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
