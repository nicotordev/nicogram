import {
  parseWorkflowConfig,
  type WorkflowConfig,
} from "@/lib/instagram-workflows";
import { prisma } from "@/lib/prisma";
import type {
  InstagramWorkflowStatus,
  InstagramWorkflowType,
} from "../../generated/prisma";

export type WorkspaceWorkflow = {
  id: string;
  name: string;
  type: InstagramWorkflowType;
  status: InstagramWorkflowStatus;
  config: WorkflowConfig;
  lastRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export async function getWorkspaceWorkflows(
  workspaceId: string,
): Promise<WorkspaceWorkflow[]> {
  const rows = await prisma.instagramWorkflow.findMany({
    where: { instagramAccountId: workspaceId },
    orderBy: { createdAt: "desc" },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    type: row.type,
    status: row.status,
    config: parseWorkflowConfig(row.config),
    lastRunAt: row.lastRunAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));
}

export type WorkspaceWorkflowsPageData = {
  account: {
    id: string;
    username: string;
    status: string;
  } | null;
  workflows: WorkspaceWorkflow[];
  audienceCounts: {
    followers: number;
    following: number;
    fans: number;
    rockstars: number;
  };
};

export async function getWorkspaceWorkflowsPageData(
  workspaceId: string,
): Promise<WorkspaceWorkflowsPageData> {
  const account = await prisma.instagramAccount.findUnique({
    where: { id: workspaceId },
    select: { id: true, username: true, status: true },
  });

  if (!account) {
    return {
      account: null,
      workflows: [],
      audienceCounts: {
        followers: 0,
        following: 0,
        fans: 0,
        rockstars: 0,
      },
    };
  }

  const [workflows, grouped] = await Promise.all([
    getWorkspaceWorkflows(workspaceId),
    prisma.instagramRelation.groupBy({
      by: ["kind"],
      where: { instagramAccountId: workspaceId },
      _count: { _all: true },
    }),
  ]);

  const followers =
    grouped.find((g) => g.kind === "FOLLOWER")?._count._all ?? 0;
  const following =
    grouped.find((g) => g.kind === "FOLLOWING")?._count._all ?? 0;

  // Conteos derivados simplificados para plantillas (exactos en audiencia).
  const { getWorkspaceRelationsSummary } =
    await import("@/lib/workspace-relations");
  const summary = await getWorkspaceRelationsSummary(workspaceId);

  return {
    account,
    workflows,
    audienceCounts: summary?.counts ?? {
      followers,
      following,
      fans: 0,
      rockstars: 0,
    },
  };
}
