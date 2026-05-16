import { AccountAvatar } from "@/components/account-avatar";
import { getWorkspaceAccount } from "@/lib/workspace-account";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkspaceNav } from "./workspace-nav";

type Props = {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspaceId } = await params;
  const account = await getWorkspaceAccount(workspaceId);
  if (!account) {
    return { title: "Workspace" };
  }
  return {
    title: `@${account.username} · Nicogram`,
    description: `Workspace de @${account.username}`,
  };
}

export default async function WorkspaceLayout({ children, params }: Props) {
  const { workspaceId } = await params;
  const account = await getWorkspaceAccount(workspaceId);

  if (!account) {
    notFound();
  }

  return (
    <div className="flex min-h-full flex-1 flex-col bg-zinc-50 font-sans dark:bg-zinc-950">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 gap-3 sm:items-center">
            <AccountAvatar
              imageURL={account.imageURL}
              username={account.username}
              size={44}
              className="mt-1 sm:mt-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Workspace
              </p>
              <h1 className="truncate text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                @{account.username}
              </h1>
              <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {account.id}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <WorkspaceNav workspaceId={workspaceId} />
            <Link
              href="/"
              className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cambiar cuenta
            </Link>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
