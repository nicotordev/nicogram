import { AccountAvatar } from "@/components/account-avatar";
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

export default async function WorkspaceOverviewPage({ params }: Props) {
  const { workspaceId } = await params;
  const account = await getWorkspaceAccount(workspaceId);

  if (!account) {
    notFound();
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Cuenta
          </p>
          <div className="mt-3 flex items-start gap-4">
            <AccountAvatar
              imageURL={account.imageURL}
              username={account.username}
              size={56}
            />
            <div className="min-w-0 flex-1">
              <p className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
                @{account.username}
              </p>
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                El workspace id es el identificador persistente de esta cuenta en Nicogram.
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Actividad
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Alta</dt>
              <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                {formatDate(account.createdAt)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Última actualización</dt>
              <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                {formatDate(account.updatedAt)}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 p-6 dark:border-zinc-700 dark:bg-zinc-900/60">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          Próximos pasos
        </h2>
        <ul className="mt-3 list-inside list-disc space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
          <li>
            Usa{" "}
            <code className="rounded bg-zinc-200 px-1 py-0.5 font-mono text-xs dark:bg-zinc-800">
              {`/workspace/${account.id}`}
            </code>{" "}
            como prefijo para rutas y datos de esta cuenta.
          </li>
          <li>
            En <strong className="text-zinc-800 dark:text-zinc-200">Ajustes</strong>{" "}
            revisa los datos almacenados (sin contraseña en pantalla).
          </li>
        </ul>
      </section>
    </main>
  );
}
