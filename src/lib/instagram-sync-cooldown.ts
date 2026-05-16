/** Intervalo mínimo entre sincronizaciones para reducir 429 de Instagram. */
export const INSTAGRAM_SYNC_COOLDOWN_MS = 2 * 60 * 1000;

export function syncCooldownRemainingMs(lastSyncedAt: Date | null): number {
  if (!lastSyncedAt) return 0;
  const elapsed = Date.now() - lastSyncedAt.getTime();
  return Math.max(0, INSTAGRAM_SYNC_COOLDOWN_MS - elapsed);
}

export function formatSyncCooldownMessage(remainingMs: number): string {
  if (remainingMs <= 0) return "";
  const totalSec = Math.ceil(remainingMs / 1000);
  if (totalSec < 60) {
    return `Espera ${totalSec} s antes de volver a sincronizar (Instagram limita las peticiones).`;
  }
  const min = Math.ceil(totalSec / 60);
  return `Espera ${min} min antes de volver a sincronizar (Instagram limita las peticiones).`;
}
