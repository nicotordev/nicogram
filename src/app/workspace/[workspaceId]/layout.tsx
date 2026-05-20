import { WorkspaceDashboardShell } from "@/components/workspace/dashboard-shell";
import { getWorkspaceAccount } from "@/lib/workspace-account";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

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
    description: `Dashboard de @${account.username} en Nicogram`,
  };
}

export default async function WorkspaceLayout({ children, params }: Props) {
  const { workspaceId } = await params;
  const account = await getWorkspaceAccount(workspaceId);

  if (!account) {
    notFound();
  }

  return (
    <WorkspaceDashboardShell account={account}>
      {children}
    </WorkspaceDashboardShell>
  );
}
