import { AccountAvatar } from "@/components/account-avatar";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import type { InstagramAccount } from "../../generated/prisma";
import { Button } from "@/components/ui/button";

type AccountOption = Pick<InstagramAccount, "id" | "username" | "imageURL">;

export default async function Home() {
  const accounts: AccountOption[] = await prisma.instagramAccount.findMany({
    orderBy: { username: "asc" },
    select: { id: true, username: true, imageURL: true },
  });

  return (
    <div className="flex min-h-full flex-1 flex-col items-center bg-zinc-50 px-4 py-16 font-sans dark:bg-zinc-950">
      <main className="w-full max-w-lg">
        <div className="mb-10 text-center sm:text-left">
          <p className="text-sm font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Nicogram
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Elige una cuenta
          </h1>
          <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
            Selecciona una cuenta de Instagram para entrar a su workspace. El id
            del workspace coincide con el id del usuario en la base de datos.
          </p>
        </div>

        {accounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No hay cuentas disponibles
            </p>
            <Button variant="outline" className="mt-4">
              Añadir cuenta
            </Button>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {accounts.map((account) => (
              <li key={account.id}>
                <Link
                  href={`/workspace/${account.id}`}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <AccountAvatar
                      imageURL={account.imageURL}
                      username={account.username}
                      size={48}
                    />
                    <div className="min-w-0 text-left">
                      <span className="block truncate text-base font-semibold text-zinc-900 dark:text-zinc-50">
                        @{account.username}
                      </span>
                      <span className="mt-0.5 block truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
                        workspace · {account.id}
                      </span>
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
                    aria-hidden
                  >
                    Entrar
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
