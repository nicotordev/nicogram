import { ProfileHeader } from "@/components/workspace/profile-header";
import { ProfileMediaGrid } from "@/components/workspace/profile-media-grid";
import { getWorkspaceProfile } from "@/lib/workspace-profile";
import { LayoutGridIcon } from "lucide-react";
import { notFound } from "next/navigation";

type Props = {
  params: Promise<{ workspaceId: string }>;
};

export const maxDuration = 120;

export default async function WorkspaceProfilePage({ params }: Props) {
  const { workspaceId } = await params;
  const profile = await getWorkspaceProfile(workspaceId);

  if (!profile) {
    notFound();
  }

  const showInactiveBanner = profile.status !== "ACTIVE";

  return (
    <div className="flex flex-1 flex-col">
      {showInactiveBanner ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          Esta cuenta no está activa ({profile.status}). Completa el login en la
          página principal para sincronizar el perfil.
        </div>
      ) : null}

      <ProfileHeader profile={profile} />

      <section className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        <div className="mb-4 flex items-center justify-center gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <LayoutGridIcon className="size-4 text-zinc-900 dark:text-zinc-50" />
          <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-900 dark:text-zinc-50">
            Publicaciones
          </h2>
        </div>

        <ProfileMediaGrid workspaceId={profile.id} media={profile.media} />
      </section>
    </div>
  );
}
