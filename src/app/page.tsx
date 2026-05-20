import {
  getInstagramAccountStatusCountsAction,
  listInstagramAccountAction,
} from "@/actions/instagram-account";
import { AccountHomePagination } from "@/components/account-home-pagination";
import { AccountSelector } from "@/components/account-selector";
import AddAccountDialog from "@/components/add-account-dialog";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AccountListEntry } from "@/lib/account-status";
import { CameraIcon } from "lucide-react";
import Image from "next/image";

type Props = {
  searchParams: Promise<{ page?: string; limit?: string }>;
};

function toListEntry(
  account: Awaited<
    ReturnType<typeof listInstagramAccountAction>
  >["accounts"][number],
): AccountListEntry {
  return {
    id: account.id,
    username: account.username,
    imageURL: account.imageURL,
    status: account.status,
    statusReason: account.statusReason,
  };
}

export default async function Home({ searchParams }: Props) {
  const params = await searchParams;

  const pageNum = Math.max(1, Number(params.page ?? "1") || 1);
  const limitNum = Math.min(
    50,
    Math.max(5, Number(params.limit ?? "20") || 20),
  );
  const offset = (pageNum - 1) * limitNum;

  const [{ accounts, total }, counts] = await Promise.all([
    listInstagramAccountAction(limitNum, offset),
    getInstagramAccountStatusCountsAction(),
  ]);
  const entries = accounts.map(toListEntry);

  return (
    <div className="min-h-screen font-sans relative">
      <Image src="https://images.pexels.com/photos/27552013/pexels-photo-27552013.jpeg" alt="Pexels background" fill className="object-cover z-0 absolute inset-0 w-full h-screen blur-xs" />
      <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:py-14">
        <Card className="gap-0 relative z-10">
          <CardHeader className="border-b border-border/60 pb-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-3 py-1 text-xs font-medium text-muted-foreground">
                <CameraIcon className="size-3.5" aria-hidden />
                Nicogram
              </div>
              <CardTitle className="text-3xl font-semibold tracking-tight">
                Tus cuentas
              </CardTitle>
              <CardDescription className="max-w-md text-base leading-relaxed">
                Elige una cuenta para abrir su workspace. Las cuentas en
                conexión o con 2FA pendiente se actualizan solas.
              </CardDescription>
            </div>
            <CardAction className="pt-1">
              <AddAccountDialog />
            </CardAction>
          </CardHeader>

          {total > 0 ? (
            <div className="flex flex-wrap gap-2 border-b border-border/60 px-6 py-4">
              <StatChip label="Total" value={total} />
              <StatChip label="Activas" value={counts.active} tone="success" />
              <StatChip label="Conectando" value={counts.pending} tone="info" />
              {counts.attention > 0 ? (
                <StatChip
                  label="Atención"
                  value={counts.attention}
                  tone="warning"
                />
              ) : null}
            </div>
          ) : null}

          <CardContent className="pt-6">
            {total === 0 ? (
              <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border bg-muted/30 px-8 py-16 text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
                  <CameraIcon className="size-7 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-lg font-medium">Aún no hay cuentas</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Conecta tu primera cuenta de Instagram para gestionar
                    perfil, publicaciones y audiencia.
                  </p>
                </div>
                <AddAccountDialog />
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                <AccountSelector
                  limit={limitNum}
                  offset={offset}
                  initialAccounts={entries}
                  total={total}
                />
                <AccountHomePagination
                  page={pageNum}
                  limit={limitNum}
                  total={total}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatChip({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number;
  tone?: "neutral" | "success" | "info" | "warning";
}) {
  const toneClass =
    tone === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
      : tone === "info"
        ? "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-200"
        : tone === "warning"
          ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
          : "border-border bg-muted/50 text-foreground";

  return (
    <div
      className={`inline-flex items-baseline gap-2 rounded-full border px-3 py-1.5 text-sm ${toneClass}`}
    >
      <span className="text-xs font-medium uppercase tracking-wide opacity-80">
        {label}
      </span>
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  );
}
