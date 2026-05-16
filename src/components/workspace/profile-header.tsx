import { AccountAvatar } from "@/components/account-avatar";
import { Badge } from "@/components/ui/badge";
import { ProfileSyncButton } from "@/components/workspace/profile-sync-button";
import { formatCount } from "@/lib/format-count";
import type { WorkspaceProfile } from "@/lib/workspace-profile";
import { BadgeCheckIcon, LockIcon } from "lucide-react";
import Link from "next/link";

type Props = {
  profile: WorkspaceProfile;
};

function formatSyncedAt(d: Date | null) {
  if (!d) return null;
  return d.toLocaleString("es", { dateStyle: "medium", timeStyle: "short" });
}

export function ProfileHeader({ profile }: Props) {
  const displayName = profile.displayName?.trim() || profile.username;
  const canSync = profile.status === "ACTIVE";
  const syncDisabledReason =
    profile.status !== "ACTIVE"
      ? "La cuenta debe estar activa (login completado)."
      : undefined;

  const postCount =
    (profile.mediaCount && profile.mediaCount > 0
      ? profile.mediaCount
      : null) ?? (profile.media.length > 0 ? profile.media.length : null);

  return (
    <header className="border-b border-zinc-200 bg-white px-4 py-8 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 sm:flex-row sm:items-start sm:gap-10">
        <div className="flex justify-center sm:justify-start">
          <AccountAvatar
            imageURL={profile.imageURL}
            username={profile.username}
            size={120}
            className="ring-2 ring-zinc-200 dark:ring-zinc-700"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <h1 className="text-center text-xl font-semibold text-zinc-900 dark:text-zinc-50 sm:text-left">
              {displayName}
            </h1>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                @{profile.username}
              </span>
              {profile.isVerified ? (
                <Badge variant="secondary" className="gap-1">
                  <BadgeCheckIcon className="size-3.5" />
                  Verificada
                </Badge>
              ) : null}
              {profile.isPrivate ? (
                <Badge variant="outline" className="gap-1">
                  <LockIcon className="size-3.5" />
                  Privada
                </Badge>
              ) : null}
            </div>
          </div>

          <ul className="mt-5 flex justify-center gap-8 sm:justify-start">
            <li className="text-center sm:text-left">
              <span className="block font-semibold text-zinc-900 dark:text-zinc-50">
                {formatCount(postCount ?? 0)}
              </span>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                publicaciones
              </span>
            </li>
            <li className="text-center sm:text-left">
              <Link
                href={`/workspace/${profile.id}/relations?tab=followers`}
                className="block transition-opacity hover:opacity-80"
              >
                <span className="block font-semibold text-zinc-900 dark:text-zinc-50">
                  {formatCount(profile.followersCount)}
                </span>
                <span className="text-sm text-zinc-600 dark:text-zinc-400">
                  seguidores
                </span>
              </Link>
            </li>
            <li className="text-center sm:text-left">
              <Link
                href={`/workspace/${profile.id}/relations?tab=following`}
                className="block transition-opacity hover:opacity-80"
              >
                <span className="block font-semibold text-zinc-900 dark:text-zinc-50">
                  {formatCount(profile.followingCount)}
                </span>
                <span className="text-sm text-zinc-600 dark:text-zinc-400">
                  seguidos
                </span>
              </Link>
            </li>
          </ul>

          {profile.biography ? (
            <p className="mt-4 whitespace-pre-line text-center text-sm leading-relaxed text-zinc-800 dark:text-zinc-200 sm:text-left">
              {profile.biography}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <ProfileSyncButton
              workspaceId={profile.id}
              disabled={!canSync}
              disabledReason={syncDisabledReason}
            />
            <Link
              href={`/workspace/${profile.id}/settings`}
              className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Ajustes
            </Link>
            <a
              href={`https://www.instagram.com/${profile.username}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Ver en Instagram
            </a>
          </div>

          {profile.lastSyncedAt ? (
            <p className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400 sm:text-left">
              Última sincronización: {formatSyncedAt(profile.lastSyncedAt)}
            </p>
          ) : (
            <p className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400 sm:text-left">
              Pulsa Sincronizar para abrir el navegador automatizado y cargar el
              perfil.
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
