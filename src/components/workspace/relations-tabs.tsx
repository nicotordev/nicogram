import { formatCount } from "@/lib/format-count";
import {
  RELATION_TAB_LABELS,
  buildRelationsListHref,
  type RelationListTab,
} from "@/lib/instagram-relations";
import Link from "next/link";

type Props = {
  workspaceId: string;
  activeTab: RelationListTab;
  counts: {
    followers: number;
    following: number;
    fans: number;
    rockstars: number;
  };
};

const TAB_ORDER: RelationListTab[] = [
  "followers",
  "following",
  "fans",
  "rockstars",
];

export function RelationsTabs({ workspaceId, activeTab, counts }: Props) {
  return (
    <nav className="flex flex-wrap gap-2 border-b border-border pb-3">
      {TAB_ORDER.map((tab) => {
        const active = tab === activeTab;
        const meta = RELATION_TAB_LABELS[tab];
        return (
          <Link
            key={tab}
            href={buildRelationsListHref(workspaceId, { tab })}
            data-active={active}
            title={meta.description}
            className="rounded-xl border border-transparent px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[active=true]:border-border data-[active=true]:bg-primary data-[active=true]:text-primary-foreground"
          >
            {meta.label}
            <span className="ml-1.5 tabular-nums opacity-80">
              {formatCount(counts[tab])}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
