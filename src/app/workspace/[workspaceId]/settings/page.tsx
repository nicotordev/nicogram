import { AccountAvatar } from "@/components/account-avatar";
import { RemoveAccountButton } from "@/components/remove-account-button";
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
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <div>
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          Ajustes de la cuenta
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Datos asociados al workspace (id = cuenta en base de datos).
        </p>
      </div>

      <dl className="divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:items-start">
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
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
                  className="break-all font-mono text-xs text-blue-600 underline underline-offset-2 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                >
                  {account.imageURL}
                </a>
              ) : (
                <span className="text-zinc-500 dark:text-zinc-400">
                  Sin URL configurada
                </span>
              )}
            </div>
          </dd>
        </div>
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:items-center">
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Usuario
          </dt>
          <dd className="font-medium text-zinc-900 dark:text-zinc-50">
            @{account.username}
          </dd>
        </div>
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:items-center">
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Workspace id
          </dt>
          <dd className="break-all font-mono text-sm text-zinc-800 dark:text-zinc-200">
            {account.id}
          </dd>
        </div>
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:items-center">
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Creada
          </dt>
          <dd className="text-sm text-zinc-800 dark:text-zinc-200">
            {formatDate(account.createdAt)}
          </dd>
        </div>
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[140px_1fr] sm:items-center">
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Actualizada
          </dt>
          <dd className="text-sm text-zinc-800 dark:text-zinc-200">
            {formatDate(account.updatedAt)}
          </dd>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            La contraseña de Instagram no se muestra en la interfaz.
          </p>
        </div>
      </dl>

      <section className="rounded-2xl border border-destructive/25 bg-destructive/5 p-5 dark:bg-destructive/10">
        <h3 className="text-sm font-semibold text-destructive">
          Zona peligrosa
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Elimina esta cuenta de Nicogram. Los datos cifrados se borrarán de la
          base de datos local.
        </p>
        <div className="mt-4">
          <RemoveAccountButton
            accountId={account.id}
            redirectHome
            trigger="button"
            username={account.username}
          />
        </div>
      </section>
    </main>
  );
}
