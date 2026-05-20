import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  WorkflowList,
  WorkflowTemplates,
} from "@/components/workspace/workflow-list";
import { WorkspacePage } from "@/components/workspace/workspace-page";
import { getWorkspaceWorkflowsPageData } from "@/lib/workspace-workflows";
import Link from "next/link";
import { notFound } from "next/navigation";

type Props = {
  params: Promise<{ workspaceId: string }>;
};

export default async function WorkspaceWorkflowsPage({ params }: Props) {
  const { workspaceId } = await params;
  const data = await getWorkspaceWorkflowsPageData(workspaceId);

  if (!data.account) notFound();

  const canCreate = data.account.status === "ACTIVE";
  const disabledReason =
    data.account.status !== "ACTIVE"
      ? "La cuenta debe estar activa para crear workflows."
      : undefined;

  return (
    <WorkspacePage
      title="Workflows"
      description="Automatiza acciones repetitivas como dejar de seguir en masa. Instagram tolera ~60 unfollows/hora y ~200/día en cuentas establecidas (configurable)."
    >
      {!canCreate ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          Esta cuenta no está activa. Completa el login para crear y ejecutar
          workflows.
        </div>
      ) : null}

      <Card>
        <CardHeader className="border-b border-border/60 pb-4">
          <CardTitle>Plantillas</CardTitle>
          <CardDescription>
            Empieza desde una plantilla. Sincroniza tu{" "}
            <Link
              href={`/workspace/${workspaceId}/relations`}
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              audiencia
            </Link>{" "}
            antes para ver cuántas cuentas se verían afectadas.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <WorkflowTemplates
            workspaceId={workspaceId}
            canCreate={canCreate}
            disabledReason={disabledReason}
            audienceCounts={data.audienceCounts}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border/60 pb-4">
          <CardTitle>Tus workflows</CardTitle>
          <CardDescription>
            Workflows guardados para esta cuenta. El worker en loop los detecta
            y ejecuta respetando el límite horario.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <WorkflowList
            workspaceId={workspaceId}
            workflows={data.workflows}
            accountActive={canCreate}
          />
        </CardContent>
      </Card>
    </WorkspacePage>
  );
}
