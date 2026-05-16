import { getWorkspaceAccount } from "@/lib/workspace-account";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkspaceNav } from "../../../components/workspace-nav";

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
    description: `Perfil de @${account.username} en Nicogram`,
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
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <Link
            href="/"
            className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
          >
            Nicogram
          </Link>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <WorkspaceNav workspaceId={workspaceId} />
            <Link
              href="/"
              className="rounded-full border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cuentas
            </Link>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
