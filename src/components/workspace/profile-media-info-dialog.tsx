"use client";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatCount } from "@/lib/format-count";
import type { WorkspaceMediaItem } from "@/lib/workspace-profile";
import {
  CalendarIcon,
  ExternalLinkIcon,
  HeartIcon,
  InfoIcon,
  MessageCircleIcon,
  PinIcon,
} from "lucide-react";
import { InstagramProxiedImage } from "@/components/instagram-proxied-image";

type Props = {
  item: WorkspaceMediaItem;
};

function mediaTypeLabel(type: string): string {
  switch (type) {
    case "VIDEO":
      return "Vídeo";
    case "REEL":
      return "Reel";
    case "CAROUSEL":
      return "Carrusel";
    default:
      return "Foto";
  }
}

function formatDate(d: Date | null): string {
  if (!d) return "—";
  return d.toLocaleString("es", { dateStyle: "medium", timeStyle: "short" });
}

export function ProfileMediaInfoDialog({ item }: Props) {
  return (
    <Dialog>
      <DialogTrigger
        nativeButton={true}
        type="button"
        className="pointer-events-auto flex size-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
        aria-label="Información de la publicación"
      >
        <InfoIcon className="size-4" />
      </DialogTrigger>
      <DialogContent className="max-w-md gap-0 overflow-hidden p-0 sm:max-w-lg">
        {item.thumbnailUrl ? (
          <div className="relative aspect-square w-full bg-zinc-900">
            <InstagramProxiedImage
              src={item.thumbnailUrl}
              alt={item.caption?.slice(0, 80) || "Publicación"}
              fill
              className="object-cover"
              sizes="512px"
            />
          </div>
        ) : null}
        <div className="space-y-4 p-5">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="text-base">Publicación</DialogTitle>
              <Badge variant="secondary">
                {mediaTypeLabel(item.mediaType)}
              </Badge>
              {item.isPinned ? (
                <Badge variant="outline" className="gap-1">
                  <PinIcon className="size-3" />
                  Fijada
                </Badge>
              ) : null}
            </div>
            <DialogDescription className="text-left">
              {item.shortcode ? `/${item.shortcode}` : item.instagramMediaPk}
            </DialogDescription>
          </DialogHeader>

          {item.caption ? (
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
              {item.caption}
            </p>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Sin descripción
            </p>
          )}

          <ul className="grid gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <li className="flex items-center gap-2">
              <HeartIcon className="size-4 shrink-0 text-zinc-500" />
              {formatCount(item.likeCount)} me gusta
            </li>
            <li className="flex items-center gap-2">
              <MessageCircleIcon className="size-4 shrink-0 text-zinc-500" />
              {formatCount(item.commentCount)} comentarios
            </li>
            <li className="flex items-center gap-2">
              <CalendarIcon className="size-4 shrink-0 text-zinc-500" />
              {formatDate(item.takenAt)}
            </li>
          </ul>

          {item.permalink ? (
            <a
              href={item.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-600 dark:hover:bg-zinc-800"
            >
              <ExternalLinkIcon className="size-4" />
              Abrir en Instagram
            </a>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
