"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useI18n } from "@/i18n/client";
import { ChecklistIcon, ListIcon, SettingsIcon } from "./icons";

const TABS = [
  { path: "/", key: "list", Icon: ListIcon },
  { path: "/checklist", key: "checklist", Icon: ChecklistIcon },
  { path: "/settings", key: "settings", Icon: SettingsIcon },
] as const;

/** The pathname is only known at request time, so the static shell shows the tabs without a highlight. */
export function BottomNav() {
  return (
    <Suspense fallback={<NavTabs pathname={null} />}>
      <ActiveNavTabs />
    </Suspense>
  );
}

function ActiveNavTabs() {
  return <NavTabs pathname={usePathname()} />;
}

function NavTabs({ pathname }: { pathname: string | null }) {
  const { m, locale, href } = useI18n();
  // Path without the language prefix, for example "/checklist".
  const current = pathname === null ? null : pathname.slice(locale.length + 1) || "/";
  const isActive = (path: string) =>
    current !== null &&
    (path === "/" ? current === "/" || current.startsWith("/item") : current.startsWith(path));

  return (
    <nav
      aria-label={m.nav.main}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-3">
        {TABS.map(({ path, key, Icon }) => {
          const active = isActive(path);
          return (
            <li key={path}>
              <Link
                href={href(path)}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                <Icon className="size-6" />
                {m.nav[key]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
