import { listInstagramAccountAction } from "@/actions/instagram-account";
import { AccountList } from "@/components/account-list";
import { AccountListItem } from "@/components/account-list-item";
import AddAccountDialog from "@/components/add-account-dialog";

// Props type accepting a promise containing pagination params
type Props = {
  searchParams: Promise<{ page?: string; limit?: string }>;
};

// Main page component
export default async function Home({ searchParams }: Props) {
  const params = await searchParams;

  const pageNum = Number(params.page ?? "1");
  const limitNum = Number(params.limit ?? "10");
  const offset = (pageNum - 1) * limitNum;

  const { accounts } = await listInstagramAccountAction(limitNum, offset);

  return (
    <div className="flex min-h-full flex-1 flex-col items-center px-4 py-16 font-sans">
      <main className="w-full max-w-lg">
        <div className="mb-10 flex flex-col gap-4 text-center sm:flex-row sm:items-start sm:justify-between sm:text-left">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Nicogram
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Elige una cuenta
            </h1>
            <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
              Selecciona una cuenta de Instagram para entrar a su workspace. El
              id del workspace coincide con el id del usuario en la base de
              datos.
            </p>
          </div>
          <div className="flex shrink-0 justify-center sm:justify-end sm:pt-1">
            <AddAccountDialog />
          </div>
        </div>

        {accounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No hay cuentas disponibles
            </p>
            <AddAccountDialog />
          </div>
        ) : (
          <AccountList
            limit={limitNum}
            offset={offset}
            initialAccounts={accounts}
          />
        )}
      </main>
    </div>
  );
}
