import { AccountAvatar } from "@/components/account-avatar";
import { RemoveAccountButton } from "@/components/remove-account-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { WorkspacePage } from "@/components/workspace/workspace-page";
import { getWorkspaceAccount } from "@/lib/workspace-account";
import { notFound } from "next/navigation";

type Props = {
  params: Promise<{ workspaceId: string }>;
};

function formatDate(d: Date) {
  return d.toLocaleString("es", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function WorkspaceSettingsPage({ params }: Props) {
  const { workspaceId } = await params;
  const account = await getWorkspaceAccount(workspaceId);

  if (!account) {
    notFound();
  }

  return (
    <WorkspacePage
      title="Ajustes"
      description="Configuración y datos del workspace en Nicogram."
    >
      <Card>
        <CardHeader className="border-b border-border/60 pb-4">
          <CardTitle>Cuenta</CardTitle>
          <CardDescription>
            Información asociada a @{account.username}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <dl className="divide-y divide-border">
            <div className="grid gap-1 py-4 sm:grid-cols-[140px_1fr] sm:items-start">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Foto de perfil
              </dt>
              <dd className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <AccountAvatar
                  imageURL={account.imageURL}
                  username={account.username}
                  size={64}
                />
                <div className="min-w-0 text-sm">
                  {account.imageURL ? (
                    <a
                      href={account.imageURL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all font-mono text-xs text-primary underline underline-offset-2"
                    >
                      {account.imageURL}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">
                      Sin URL configurada
                    </span>
                  )}
                </div>
              </dd>
            </div>
            <div className="grid gap-1 py-4 sm:grid-cols-[140px_1fr] sm:items-center">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Usuario
              </dt>
              <dd className="font-medium">@{account.username}</dd>
            </div>
            <div className="grid gap-1 py-4 sm:grid-cols-[140px_1fr] sm:items-center">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Workspace id
              </dt>
              <dd className="break-all font-mono text-sm">{account.id}</dd>
            </div>
            <div className="grid gap-1 py-4 sm:grid-cols-[140px_1fr] sm:items-center">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Creada
              </dt>
              <dd className="text-sm">{formatDate(account.createdAt)}</dd>
            </div>
            <div className="grid gap-1 py-4 sm:grid-cols-[140px_1fr] sm:items-center">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Actualizada
              </dt>
              <dd className="text-sm">{formatDate(account.updatedAt)}</dd>
            </div>
            <div className="py-4">
              <p className="text-sm text-muted-foreground">
                La contraseña de Instagram no se muestra en la interfaz.
              </p>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card className="border-destructive/25 bg-destructive/5 dark:bg-destructive/10">
        <CardHeader>
          <CardTitle className="text-destructive">Zona peligrosa</CardTitle>
          <CardDescription>
            Elimina esta cuenta de Nicogram. Los datos cifrados se borrarán de
            la base de datos local.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RemoveAccountButton
            accountId={account.id}
            redirectHome
            trigger="button"
            username={account.username}
          />
        </CardContent>
      </Card>
    </WorkspacePage>
  );
}
