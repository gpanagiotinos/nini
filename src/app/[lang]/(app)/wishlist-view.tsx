"use client";

import Link from "next/link";
import { useState } from "react";
import { AddItemForm } from "@/components/add-item-form";
import { CheckMark } from "@/components/check-badge";
import { ProductImage } from "@/components/product-image";
import { Skeleton } from "@/components/skeleton";
import { WithList } from "@/components/with-list";
import { CATEGORIES } from "@/lib/catalog";
import { overallResult, runChecks } from "@/lib/checks";
import { useItems } from "@/lib/data/hooks";
import { formatPrice } from "@/lib/format";
import type { Requirements } from "@/lib/requirements";
import type { Item, List } from "@/lib/types";
import { useI18n } from "@/i18n/client";

type Filter = "all" | "wanted" | "done";

export function WishlistView() {
  return <WithList>{({ list }) => <Wishlist list={list} />}</WithList>;
}

function Wishlist({ list }: { list: List }) {
  const { m, locale } = useI18n();
  const items = useItems(list.id);
  const [filter, setFilter] = useState<Filter>("all");

  if (items.error) throw items.error;
  if (!items.data) return <Skeleton blocks={3} />;

  const all = items.data;
  const wanted = all.filter((i) => i.status === "wanted");
  const currency = list.requirements.currency;
  const total = wanted.reduce((sum, i) => (i.price !== null && (i.currency ?? currency) === currency ? sum + i.price : sum), 0);
  const shown = all.filter((i) => filter === "all" || (filter === "wanted" ? i.status === "wanted" : i.status !== "wanted"));

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-bold">{list.name}</h1>
        <p className="text-sm text-muted">
          {m.list.count(all.length)}
          {total > 0 && ` · ${m.list.total(formatPrice(total, currency, locale))}`}
        </p>
      </header>

      <AddItemForm />

      {all.length === 0 ? (
        <p className="mt-8 text-center text-muted">{m.list.empty}</p>
      ) : (
        <>
          <div role="group" className="mt-6 mb-2 flex gap-2">
            {(
              [
                ["all", m.list.filterAll],
                ["wanted", m.list.stillToBuy],
                ["done", m.statuses.bought],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                  filter === key ? "bg-accent text-accent-text" : "bg-surface-2 text-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {CATEGORIES.map((category) => {
            const group = shown.filter((i) => i.category === category);
            if (group.length === 0) return null;
            return (
              <section key={category} className="mt-5">
                <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted uppercase">{m.categories[category]}</h2>
                <ul className="card divide-y divide-border overflow-hidden">
                  {group.map((item) => (
                    <ItemRow key={item.id} item={item} requirements={list.requirements} />
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </>
  );
}

function ItemRow({ item, requirements }: { item: Item; requirements: Requirements }) {
  const { m, locale, href } = useI18n();
  const result = overallResult(runChecks(item, requirements));
  const done = item.status !== "wanted";
  return (
    <li>
      <Link href={href(`/item?id=${item.id}`)} className="flex items-center gap-3 p-3">
        <ProductImage src={item.image_url} className="size-14 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className={`truncate font-medium ${done ? "text-muted line-through" : ""}`}>{item.title}</p>
          <p className="truncate text-sm text-muted">
            {[item.shop, item.price !== null ? formatPrice(item.price, item.currency, locale) : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {done && <p className="text-xs font-medium text-ok">{m.statuses[item.status]}</p>}
        </div>
        {result && <CheckMark result={result} />}
      </Link>
    </li>
  );
}
