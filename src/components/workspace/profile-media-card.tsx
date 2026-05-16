"use client";

import { archiveWorkspaceMediaAction } from "@/actions/workspace-profile";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProfileMediaInfoDialog } from "@/components/workspace/profile-media-info-dialog";
import { cn } from "@/lib/utils";
import type { WorkspaceMediaItem } from "@/lib/workspace-profile";
import {
  ClapperboardIcon,
  ExternalLinkIcon,
  EyeOffIcon,
  ImagesIcon,
  MoreHorizontalIcon,
  PinIcon,
  PlayIcon,
} from "lucide-react";
import { InstagramProxiedImage } from "@/components/instagram-proxied-image";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

type Props = {
  workspaceId: string;
  item: WorkspaceMediaItem;
};

function MediaTypeIcon({ type }: { type: string }) {
  if (type === "REEL") {
    return <ClapperboardIcon className="size-4 text-white drop-shadow" />;
  }
  if (type === "VIDEO") {
    return <PlayIcon className="size-4 text-white drop-shadow" />;
  }
  if (type === "CAROUSEL") {
    return <ImagesIcon className="size-4 text-white drop-shadow" />;
  }
  return null;
}

export function ProfileMediaCard({ workspaceId, item }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function hideFromNicogram() {
    startTransition(async () => {
      const result = await archiveWorkspaceMediaAction(workspaceId, item.id);
      if (result.ok) {
        toast.success("Ocultada en Nicogram");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <article
      className={cn(
        "group relative aspect-square overflow-hidden rounded-md bg-zinc-200 dark:bg-zinc-800",
        pending && "opacity-60",
      )}
    >
      {item.thumbnailUrl ? (
        <InstagramProxiedImage
          src={item.thumbnailUrl}
          alt={item.caption?.slice(0, 80) || "Publicación"}
          fill
          className="object-cover transition-transform group-hover:scale-105"
          sizes="(max-width: 768px) 33vw, 200px"
        />
      ) : (
        <div className="flex h-full items-center justify-center text-xs text-zinc-500">
          Sin vista previa
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/25" />

      {item.isPinned ? (
        <span className="absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
          <PinIcon className="size-3" aria-hidden />
          Fijada
        </span>
      ) : null}

      <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-1 p-2">
        <ProfileMediaInfoDialog item={item} />
        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
          <MediaTypeIcon type={item.mediaType} />
          <DropdownMenu>
            <DropdownMenuTrigger
              nativeButton={true}
              type="button"
              className="pointer-events-auto flex size-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70"
              aria-label="Opciones de publicación"
            >
              <MoreHorizontalIcon className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {item.permalink ? (
                <DropdownMenuItem
                  render={
                    <a
                      href={item.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                >
                  <ExternalLinkIcon className="size-4" />
                  Ver en Instagram
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onClick={hideFromNicogram} disabled={pending}>
                <EyeOffIcon className="size-4" />
                Ocultar en Nicogram
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </article>
  );
}
