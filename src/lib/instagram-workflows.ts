import type {
  InstagramWorkflowStatus,
  InstagramWorkflowType,
} from "../../generated/prisma";

export type WorkflowConfig = {
  maxPerRun: number;
  delayMs: number;
  skipVerified: boolean;
};

export const DEFAULT_WORKFLOW_CONFIG: WorkflowConfig = {
  maxPerRun: 60,
  delayMs: 45_000,
  skipVerified: true,
};

export type WorkflowTemplate = {
  type: InstagramWorkflowType;
  title: string;
  description: string;
  defaultName: string;
  icon: "rockstars" | "following" | "followers";
  /** Clave en counts de audiencia, si aplica. */
  audienceCountKey?: "rockstars" | "following" | "fans" | "followers";
  available: boolean;
  comingSoon?: boolean;
};

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    type: "UNFOLLOW_ROCKSTARS",
    title: "Dejar de seguir rockstars",
    description:
      "Dejas de seguir cuentas que tú sigues pero no te siguen. Ideal para limpiar el ratio.",
    defaultName: "Unfollow rockstars",
    icon: "rockstars",
    audienceCountKey: "rockstars",
    available: true,
  },
  {
    type: "UNFOLLOW_FOLLOWING_BATCH",
    title: "Dejar de seguir en masa",
    description:
      "Recorre tu lista de seguidos y deja de seguir por lotes, con pausa entre acciones para reducir riesgo.",
    defaultName: "Unfollow masivo",
    icon: "following",
    audienceCountKey: "following",
    available: true,
  },
];

export const WORKFLOW_TYPE_LABEL: Record<InstagramWorkflowType, string> = {
  UNFOLLOW_ROCKSTARS: "Unfollow rockstars",
  UNFOLLOW_FOLLOWING_BATCH: "Unfollow masivo",
};

export const WORKFLOW_STATUS_LABEL: Record<InstagramWorkflowStatus, string> = {
  DRAFT: "Borrador",
  READY: "Listo",
  RUNNING: "En ejecución",
  PAUSED: "Pausado",
  COMPLETED: "Completado",
  FAILED: "Fallido",
  CANCELLED: "Cancelado",
};

export function parseWorkflowConfig(raw: unknown): WorkflowConfig {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_WORKFLOW_CONFIG;
  }
  const c = raw as Partial<WorkflowConfig>;
  return {
    maxPerRun:
      typeof c.maxPerRun === "number" && c.maxPerRun > 0
        ? Math.min(500, Math.floor(c.maxPerRun))
        : DEFAULT_WORKFLOW_CONFIG.maxPerRun,
    delayMs:
      typeof c.delayMs === "number" && c.delayMs >= 0
        ? Math.min(60_000, Math.floor(c.delayMs))
        : DEFAULT_WORKFLOW_CONFIG.delayMs,
    skipVerified:
      typeof c.skipVerified === "boolean"
        ? c.skipVerified
        : DEFAULT_WORKFLOW_CONFIG.skipVerified,
  };
}

export function formatWorkflowConfigSummary(config: WorkflowConfig): string {
  const delaySec = Math.round(config.delayMs / 1000);
  return `${config.maxPerRun} por ejecución · ${delaySec}s entre acciones${
    config.skipVerified ? " · omitir verificados" : ""
  }`;
}

export function getWorkflowTemplate(
  type: InstagramWorkflowType,
): WorkflowTemplate | undefined {
  return WORKFLOW_TEMPLATES.find((t) => t.type === type);
}
