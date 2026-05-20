import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProfileHeader } from "@/components/workspace/profile-header";
import { ProfileMediaGrid } from "@/components/workspace/profile-media-grid";
import { WorkspacePage } from "@/components/workspace/workspace-page";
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
    <>
      {showInactiveBanner ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          Esta cuenta no está activa ({profile.status}). Completa el login en la
          página principal para sincronizar el perfil.
        </div>
      ) : null}

      <WorkspacePage>
        <Card className="gap-0 py-0">
          <CardContent className="pt-6">
            <ProfileHeader profile={profile} embedded />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border/60 pb-4">
            <div className="flex items-center gap-2">
              <LayoutGridIcon className="size-4 text-muted-foreground" />
              <CardTitle>Publicaciones</CardTitle>
            </div>
            <CardDescription>
              Grid sincronizado desde el perfil de Instagram
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <ProfileMediaGrid workspaceId={profile.id} media={profile.media} />
          </CardContent>
        </Card>
      </WorkspacePage>
    </>
  );
}
