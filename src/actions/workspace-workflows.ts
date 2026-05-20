"use server";

import {
  DEFAULT_WORKFLOW_CONFIG,
  getWorkflowTemplate,
  parseWorkflowConfig,
  type WorkflowConfig,
} from "@/lib/instagram-workflows";
import { prisma } from "@/lib/prisma";
import {
  formatUnfollowRateLimitMessage,
  getUnfollowQuota,
} from "@/lib/workflow/unfollow-rate-limit";
import { revalidatePath } from "next/cache";
import type { InstagramWorkflowType } from "../../generated/prisma";

export type CreateWorkflowResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export type DeleteWorkflowResult = { ok: true } | { ok: false; error: string };

export type RunWorkflowResult = { ok: true } | { ok: false; error: string };

const RUNNABLE_STATUSES = new Set(["READY", "PAUSED", "COMPLETED", "FAILED"]);

function parseConfigFromForm(formData: FormData): WorkflowConfig {
  const maxPerRun = Number(formData.get("maxPerRun"));
  const delaySec = Number(formData.get("delaySec"));
  const skipVerified = formData.get("skipVerified") === "on";

  return parseWorkflowConfig({
    maxPerRun: Number.isFinite(maxPerRun)
      ? maxPerRun
      : DEFAULT_WORKFLOW_CONFIG.maxPerRun,
    delayMs: Number.isFinite(delaySec)
      ? Math.max(0, delaySec) * 1000
      : DEFAULT_WORKFLOW_CONFIG.delayMs,
    skipVerified,
  });
}

export async function createWorkflowAction(
  workspaceId: string,
  formData: FormData,
): Promise<CreateWorkflowResult> {
  const id = workspaceId.trim();
  if (!id) return { ok: false, error: "Workspace inválido." };

  const type = String(formData.get("type") ?? "") as InstagramWorkflowType;
  const template = getWorkflowTemplate(type);
  if (!template?.available) {
    return { ok: false, error: "Tipo de workflow no disponible." };
  }

  const name =
    String(formData.get("name") ?? "").trim() || template.defaultName;
  const config = parseConfigFromForm(formData);

  const account = await prisma.instagramAccount.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!account) return { ok: false, error: "La cuenta no existe." };
  if (account.status !== "ACTIVE") {
    return {
      ok: false,
      error: "La cuenta debe estar activa para crear workflows.",
    };
  }

  const workflow = await prisma.instagramWorkflow.create({
    data: {
      instagramAccountId: id,
      name,
      type,
      status: "READY",
      config,
    },
    select: { id: true },
  });

  revalidatePath(`/workspace/${id}/workflows`);
  return { ok: true, id: workflow.id };
}

export async function deleteWorkflowAction(
  workspaceId: string,
  workflowId: string,
): Promise<DeleteWorkflowResult> {
  const id = workspaceId.trim();
  if (!id) return { ok: false, error: "Workspace inválido." };

  const existing = await prisma.instagramWorkflow.findFirst({
    where: { id: workflowId, instagramAccountId: id },
    select: { id: true, status: true },
  });
  if (!existing) return { ok: false, error: "Workflow no encontrado." };
  if (existing.status === "RUNNING") {
    return {
      ok: false,
      error: "No puedes eliminar un workflow en ejecución.",
    };
  }

  await prisma.instagramWorkflow.delete({ where: { id: workflowId } });
  revalidatePath(`/workspace/${id}/workflows`);
  return { ok: true };
}

export async function runWorkflowAction(
  workspaceId: string,
  workflowId: string,
): Promise<RunWorkflowResult> {
  const id = workspaceId.trim();
  if (!id) return { ok: false, error: "Workspace inválido." };

  const workflow = await prisma.instagramWorkflow.findFirst({
    where: { id: workflowId, instagramAccountId: id },
    select: {
      id: true,
      status: true,
      instagramAccount: { select: { status: true } },
    },
  });

  if (!workflow) return { ok: false, error: "Workflow no encontrado." };
  if (workflow.status === "RUNNING") {
    return { ok: false, error: "El workflow ya está en ejecución." };
  }
  if (!RUNNABLE_STATUSES.has(workflow.status)) {
    return { ok: false, error: "Este workflow no se puede ejecutar." };
  }
  if (workflow.instagramAccount.status !== "ACTIVE") {
    return {
      ok: false,
      error: "La cuenta debe estar activa para ejecutar workflows.",
    };
  }

  const otherRunning = await prisma.instagramWorkflow.count({
    where: { status: "RUNNING" },
  });
  if (otherRunning > 0) {
    return {
      ok: false,
      error: "Hay otro workflow en ejecución. Espera a que termine.",
    };
  }

  if (workflow.status !== "READY") {
    await prisma.instagramWorkflow.update({
      where: { id: workflowId },
      data: { status: "READY" },
    });
  }

  const usage = await getUnfollowQuota(prisma, id);
  if (usage.remaining <= 0) {
    return {
      ok: false,
      error: formatUnfollowRateLimitMessage(usage),
    };
  }

  revalidatePath(`/workspace/${id}/workflows`);
  return { ok: true };
}
