"use client";

import { AccountAvatar } from "@/components/account-avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  LayoutGridIcon,
  SettingsIcon,
  UsersIcon,
  WorkflowIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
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

const STATUS_TONE: Record<
  InstagramAccountStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  ACTIVE: "secondary",
  PENDING: "outline",
  TWO_FACTOR_REQUIRED: "outline",
  BLOCKED: "destructive",
  DELETED: "destructive",
};

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  isActive: (pathname: string, base: string) => boolean;
};

const NAV_ITEMS: NavItem[] = [
  {
    href: "",
    label: "Perfil",
    icon: LayoutGridIcon,
    isActive: (p, b) => p === b,
  },
  {
    href: "/relations",
    label: "Audiencia",
    icon: UsersIcon,
    isActive: (p, b) => p.startsWith(`${b}/relations`),
  },
  {
    href: "/settings",
    label: "Ajustes",
    icon: SettingsIcon,
    isActive: (p, b) => p.startsWith(`${b}/settings`),
  },
  {
    href: "/workflows",
    label: "Workflows",
    icon: WorkflowIcon,
    isActive: (p, b) => p.startsWith(`${b}/workflows`),
  },
];

type Props = {
  account: WorkspaceAccountSummary;
  children: React.ReactNode;
};

export function WorkspaceDashboardShell({ account, children }: Props) {
  const pathname = usePathname();
  const base = `/workspace/${account.id}`;
  const displayName = account.displayName?.trim() || account.username;
  const activePage =
    NAV_ITEMS.find((i) => i.isActive(pathname, base))?.label ?? "Perfil";

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                render={
                  <Link href="/">
                    <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                      <span className="text-sm font-bold">N</span>
                    </div>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-semibold">Nicogram</span>
                      <span className="truncate text-xs text-muted-foreground">
                        Instagram workspace
                      </span>
                    </div>
                  </Link>
                }
              />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Navegación</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV_ITEMS.map((item) => {
                  const href = `${base}${item.href}`;
                  return (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton
                        isActive={item.isActive(pathname, base)}
                        tooltip={item.label}
                        render={
                          <Link href={href}>
                            <item.icon />
                            <span>{item.label}</span>
                          </Link>
                        }
                      />
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={
                  <Link href="/">
                    <ArrowLeftIcon />
                    <span>Todas las cuentas</span>
                  </Link>
                }
                tooltip="Todas las cuentas"
              />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <SidebarTrigger className="-ml-1" />

          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 flex-1 items-center gap-1.5 text-sm"
          >
            <Link
              href={base}
              className="truncate font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              @{account.username}
            </Link>
            <ChevronRightIcon
              className="size-3.5 shrink-0 text-muted-foreground/70"
              aria-hidden
            />
            <span className="truncate font-semibold text-foreground">
              {activePage}
            </span>
          </nav>

          <DropdownMenu>
            <DropdownMenuTrigger
              nativeButton={false}
              render={
                <button
                  type="button"
                  className={cn(
                    "flex items-center gap-2.5 rounded-full border border-border/60 bg-muted/40 py-1 pl-1 pr-3 transition-colors",
                    "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
                  )}
                  aria-label={`Menú de @${account.username}`}
                >
                  <AccountAvatar
                    imageURL={account.imageURL}
                    username={account.username}
                    size={32}
                    className="ring-2 ring-background"
                  />
                  <span className="hidden max-w-32 truncate text-left text-sm font-medium sm:block">
                    {displayName}
                  </span>
                </button>
              }
            />
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex items-center gap-3">
                    <AccountAvatar
                      imageURL={account.imageURL}
                      username={account.username}
                      size={36}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{displayName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        @{account.username}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={STATUS_TONE[account.status]}
                    className="mt-2 h-5 w-fit px-1.5 text-[10px] font-normal"
                  >
                    {STATUS_LABEL[account.status]}
                  </Badge>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem render={<Link href={`${base}/settings`} />}>
                <SettingsIcon className="size-4" />
                Ajustes
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/" />}>
                <ArrowLeftIcon className="size-4" />
                Todas las cuentas
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <div className="flex flex-1 flex-col overflow-y-auto">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
