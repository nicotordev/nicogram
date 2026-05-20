"use client";

import { AccountAvatar } from "@/components/account-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ArrowLeftIcon,
  LayoutGridIcon,
  MenuIcon,
  SettingsIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { InstagramAccountStatus } from "../../../generated/prisma";

type WorkspaceAccountSummary = {
  id: string;
  username: string;
  displayName: string | null;
  imageURL: string | null;
  status: InstagramAccountStatus;
};

const STATUS_LABEL: Record<InstagramAccountStatus, string> = {
  ACTIVE: "Activa",
  PENDING: "Conectando",
  TWO_FACTOR_REQUIRED: "2FA",
  BLOCKED: "Bloqueada",
  DELETED: "Eliminada",
};

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutGridIcon;
  isActive: (pathname: string, base: string) => boolean;
};

function SidebarNav({
  account,
  pathname,
  onNavigate,
}: {
  account: WorkspaceAccountSummary;
  pathname: string;
  onNavigate?: () => void;
}) {
  const base = `/workspace/${account.id}`;
  const items: NavItem[] = [
    {
      href: base,
      label: "Perfil",
      icon: LayoutGridIcon,
      isActive: (p, b) => p === b,
    },
    {
      href: `${base}/relations`,
      label: "Audiencia",
      icon: UsersIcon,
      isActive: (p, b) => p.startsWith(`${b}/relations`),
    },
    {
      href: `${base}/settings`,
      label: "Ajustes",
      icon: SettingsIcon,
      isActive: (p, b) => p.startsWith(`${b}/settings`),
    },
  ];

  return (
    <nav className="flex flex-col gap-1 px-3">
      {items.map(({ href, label, icon: Icon, isActive }) => {
        const active = isActive(pathname, base);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            data-active={active}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent({
  account,
  pathname,
  onNavigate,
}: {
  account: WorkspaceAccountSummary;
  pathname: string;
  onNavigate?: () => void;
}) {
  const displayName = account.displayName?.trim() || account.username;

  return (
    <>
      <div className="border-b border-border px-4 py-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground"
        >
          Nicogram
        </Link>
      </div>

      <div className="border-b border-border px-4 py-4">
        <div className="flex items-center gap-3">
          <AccountAvatar
            imageURL={account.imageURL}
            username={account.username}
            size={44}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-foreground">
              {displayName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              @{account.username}
            </p>
            <Badge
              variant="secondary"
              className="mt-1.5 h-5 px-1.5 text-[10px]"
            >
              {STATUS_LABEL[account.status]}
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex-1 py-4">
        <SidebarNav
          account={account}
          pathname={pathname}
          onNavigate={onNavigate}
        />
      </div>

      <div className="border-t border-border p-3">
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start gap-2"
          render={<Link href="/" onClick={onNavigate} />}
        >
          <ArrowLeftIcon className="size-4" />
          Todas las cuentas
        </Button>
      </div>
    </>
  );
}

type Props = {
  account: WorkspaceAccountSummary;
  children: React.ReactNode;
};

export function WorkspaceDashboardShell({ account, children }: Props) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const displayName = account.displayName?.trim() || account.username;

  return (
    <div className="flex min-h-full bg-muted/40">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <SidebarContent account={account} pathname={pathname} />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Cerrar menú"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-[min(100%,18rem)] flex-col bg-card shadow-xl">
            <div className="flex items-center justify-end border-b border-border px-3 py-2">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setMobileOpen(false)}
                aria-label="Cerrar menú"
              >
                <XIcon className="size-4" />
              </Button>
            </div>
            <SidebarContent
              account={account}
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-card/80 lg:hidden">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menú"
          >
            <MenuIcon className="size-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{displayName}</p>
            <p className="truncate text-xs text-muted-foreground">
              @{account.username}
            </p>
          </div>
        </header>

        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
