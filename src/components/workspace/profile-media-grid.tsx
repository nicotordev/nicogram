import { ProfileMediaCard } from "@/components/workspace/profile-media-card";
import type { WorkspaceMediaItem } from "@/lib/workspace-profile";
import { Grid3x3Icon } from "lucide-react";

type Props = {
  workspaceId: string;
  media: WorkspaceMediaItem[];
};

export function ProfileMediaGrid({ workspaceId, media }: Props) {
  if (media.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center dark:border-zinc-700 dark:bg-zinc-900">
        <Grid3x3Icon className="size-10 text-zinc-400" />
        <p className="mt-4 text-sm font-medium text-zinc-800 dark:text-zinc-200">
          Aún no hay publicaciones aquí
        </p>
        <p className="mt-2 max-w-sm text-sm text-zinc-600 dark:text-zinc-400">
          Sincroniza el perfil para importar las publicaciones recientes desde
          Instagram y administrarlas en Nicogram.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-1 sm:gap-1.5 md:grid-cols-3">
      {media.map((item) => (
        <ProfileMediaCard key={item.id} workspaceId={workspaceId} item={item} />
      ))}
    </div>
  );
}
