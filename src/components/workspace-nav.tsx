"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function WorkspaceNav({ workspaceId }: { workspaceId: string }) {
  const pathname = usePathname();
  const base = `/workspace/${workspaceId}`;
  const items = [
    { href: base, label: "Perfil", active: pathname === base },
    {
      href: `${base}/relations`,
      label: "Audiencia",
      active: pathname.startsWith(`${base}/relations`),
    },
    {
      href: `${base}/settings`,
      label: "Ajustes",
      active: pathname.startsWith(`${base}/settings`),
    },
  ];

  return (
    <nav className="flex rounded-full bg-zinc-100 p-1 dark:bg-zinc-800/80">
      {items.map(({ href, label, active }) => (
        <Link
          key={href}
          href={href}
          data-active={active}
          className="rounded-full px-4 py-2 text-sm font-medium transition-colors hover:bg-zinc-200/80 data-[active=true]:bg-zinc-900 data-[active=true]:text-white dark:hover:bg-zinc-700/80 dark:data-[active=true]:bg-zinc-100 dark:data-[active=true]:text-zinc-900"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
