/** Intervalo mínimo entre sincronizaciones de seguidores/seguidos. */
export const INSTAGRAM_RELATIONS_SYNC_COOLDOWN_MS = 5 * 60 * 1000;

export function relationsSyncCooldownRemainingMs(
  lastRelationsSyncedAt: Date | null,
): number {
  if (!lastRelationsSyncedAt) return 0;
  const elapsed = Date.now() - lastRelationsSyncedAt.getTime();
  return Math.max(0, INSTAGRAM_RELATIONS_SYNC_COOLDOWN_MS - elapsed);
}

export function formatRelationsSyncCooldownMessage(
  remainingMs: number,
): string {
  if (remainingMs <= 0) return "";
  const totalSec = Math.ceil(remainingMs / 1000);
  if (totalSec < 60) {
    return `Espera ${totalSec} s antes de volver a sincronizar relaciones.`;
  }
  const min = Math.ceil(totalSec / 60);
  return `Espera ${min} min antes de volver a sincronizar relaciones.`;
}
