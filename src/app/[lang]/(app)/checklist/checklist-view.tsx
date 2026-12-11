"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addChecklistItem } from "@/app/actions/items";
import type { FormState } from "@/app/actions/form-state";
import { FormMessage } from "@/components/form-bits";
import { Skeleton } from "@/components/skeleton";
import { WithList } from "@/components/with-list";
import { CATEGORIES, CHECKLIST, type ChecklistKey } from "@/lib/catalog";
import { revalidateData, useItems } from "@/lib/data/hooks";
import type { Item, List } from "@/lib/types";
import { useI18n } from "@/i18n/client";

export function ChecklistView() {
  return <WithList>{({ list }) => <Checklist list={list} />}</WithList>;
}

function Checklist({ list }: { list: List }) {
  const { m, href } = useI18n();
  const router = useRouter();
  const items = useItems(list.id);
  const [pending, startTransition] = useTransition();
  const [adding, setAdding] = useState<string | null>(null);
  const [result, setResult] = useState<FormState>(undefined);

  if (items.error) throw items.error;
  if (!items.data) return <Skeleton blocks={3} />;

  const byKey = new Map<string, Item[]>();
  for (const item of items.data) {
    if (item.checklist_key) byKey.set(item.checklist_key, [...(byKey.get(item.checklist_key) ?? []), item]);
  }
  const musts = CHECKLIST.filter((e) => e.priority === "must");
  const covered = musts.filter((e) => byKey.has(e.key)).length;

  const add = (key: string) => {
    setAdding(key);
    startTransition(async () => {
      const outcome = await addChecklistItem(key);
      setResult(outcome);
      if (outcome?.itemId) {
        await revalidateData();
        router.push(href(`/item?id=${outcome.itemId}`));
      }
    });
  };

  return (
    <>
      <h1 className="text-2xl font-bold">{m.checklist.title}</h1>
      <p className="mt-1 text-muted">{m.checklist.intro}</p>
      <div className="mt-4">
        <p className="mb-1 text-sm font-medium">{m.checklist.progress(covered, musts.length)}</p>
        <div className="h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-accent" style={{ width: `${(covered / musts.length) * 100}%` }} />
        </div>
      </div>
      <div className="mt-3">
        <FormMessage state={result?.error ? result : undefined} />
      </div>

      {CATEGORIES.map((category) => {
        const entries = CHECKLIST.filter((e) => e.category === category);
        if (entries.length === 0) return null;
        return (
          <section key={category} className="mt-6">
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted uppercase">{m.categories[category]}</h2>
            <ul className="card divide-y divide-border">
              {entries.map((entry) => {
                const linked = byKey.get(entry.key) ?? [];
                return (
                  <li key={entry.key} className="flex items-center gap-3 p-3">
                    <span
                      aria-hidden="true"
                      className={`size-5 shrink-0 rounded-full border-2 ${
                        linked.length > 0 ? "border-ok bg-ok" : "border-border"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {m.checklist.entries[entry.key as ChecklistKey]}
                        {entry.priority === "nice" && (
                          <span className="ml-2 text-xs font-normal text-muted">{m.priorities.nice}</span>
                        )}
                      </p>
                      {linked.map((item) => (
                        <Link
                          key={item.id}
                          href={href(`/item?id=${item.id}`)}
                          className="block truncate text-sm text-accent underline"
                        >
                          {item.title} · {m.statuses[item.status]}
                        </Link>
                      ))}
                    </div>
                    {linked.length === 0 && (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => add(entry.key)}
                        className="btn btn-secondary min-h-9 shrink-0 px-3 py-1 text-sm"
                      >
                        {pending && adding === entry.key ? m.common.working : m.checklist.add}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
