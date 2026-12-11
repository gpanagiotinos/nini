"use client";

import Link from "next/link";
import { notFound, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteItem, readItemAgain, setItemStatus } from "@/app/actions/items";
import type { FormState } from "@/app/actions/form-state";
import { CheckMark } from "@/components/check-badge";
import { ConfirmButton } from "@/components/confirm-button";
import { FormMessage } from "@/components/form-bits";
import { BackIcon, ExternalIcon, RefreshIcon } from "@/components/icons";
import { ProductImage } from "@/components/product-image";
import { Skeleton, SectionTitle } from "@/components/skeleton";
import { WithList } from "@/components/with-list";
import { STATUSES } from "@/lib/catalog";
import { runChecks } from "@/lib/checks";
import { revalidateData, useItem } from "@/lib/data/hooks";
import { formatDate, formatPrice } from "@/lib/format";
import { specKeysFor, SPEC_KEYS, type SpecKey, type Specs } from "@/lib/specs";
import type { Item, List, Member } from "@/lib/types";
import type { NoticeKey } from "@/i18n/messages";
import { useI18n } from "@/i18n/client";
import { ItemEditForm } from "./item-edit-form";

const UUID = /^[0-9a-f-]{36}$/i;

export function ItemView() {
  const params = useSearchParams();
  const raw = params.get("id");
  const id = raw && UUID.test(raw) ? raw : null;
  const notice = params.get("notice");
  if (!id) notFound();
  return (
    <WithList>
      {({ list, members, userId }) => (
        <ItemScreen id={id} list={list} members={members} userId={userId} notice={notice === "aiLimit" ? notice : null} />
      )}
    </WithList>
  );
}

function ItemScreen(props: { id: string; list: List; members: Member[]; userId: string; notice: NoticeKey | null }) {
  const { m, locale, href } = useI18n();
  const router = useRouter();
  const query = useItem(props.id);
  const [editing, setEditing] = useState(false);
  const [result, setResult] = useState<FormState>(props.notice ? { message: props.notice } : undefined);
  const [pending, startTransition] = useTransition();

  if (query.error) throw query.error;
  if (query.data === null) notFound();
  if (!query.data) return <Skeleton blocks={2} />;
  const item = query.data;

  const run = (action: () => Promise<FormState>) =>
    startTransition(async () => {
      const outcome = await action();
      setResult(outcome);
      if (!outcome?.error) await revalidateData();
    });

  const addedBy = props.members.find((mem) => mem.user_id === item.added_by);
  const addedByName = !addedBy
    ? null
    : addedBy.user_id === props.userId
      ? m.settings.you
      : (addedBy.display_name ?? m.settings.partner);

  return (
    <article>
      <Link href={href("/")} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted">
        <BackIcon className="size-4" />
        {m.item.back}
      </Link>

      <div className="flex gap-4">
        <ProductImage src={item.image_url} className="size-28 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <h1 className="text-xl leading-tight font-bold">{item.title}</h1>
          {item.brand && <p className="text-sm text-muted">{item.brand}</p>}
          {item.price !== null && (
            <p className="mt-1 text-lg font-semibold">{formatPrice(item.price, item.currency, locale)}</p>
          )}
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-accent underline"
            >
              {item.shop ?? m.item.openShop}
              <ExternalIcon className="size-4" />
            </a>
          )}
        </div>
      </div>

      <div role="group" aria-label={m.item.status} className="mt-5 grid grid-cols-3 gap-2">
        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            disabled={pending}
            aria-pressed={item.status === status}
            onClick={() => run(() => setItemStatus(item.id, status))}
            className={`btn text-sm ${item.status === status ? "btn-primary" : "btn-secondary"}`}
          >
            {m.statuses[status]}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        <FormMessage state={result} />
        <p className="text-sm text-muted">
          {m.item.readStatus[item.read_status]}
          {item.read_at && ` ${m.item.readAt(formatDate(item.read_at, locale))}.`}
        </p>
        {item.url && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => readItemAgain(item.id))}
            className="btn btn-secondary w-full text-sm"
          >
            <RefreshIcon className={`size-4 ${pending ? "animate-spin" : ""}`} />
            {pending ? m.list.reading : m.item.readAgain}
          </button>
        )}
      </div>

      <Checks item={item} list={props.list} />

      {editing ? (
        <ItemEditForm
          item={item}
          onDone={() => {
            setEditing(false);
            setResult({ message: "saved" });
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <SectionTitle
            action={
              <button type="button" onClick={() => setEditing(true)} className="text-sm font-medium text-accent underline">
                {m.common.edit}
              </button>
            }
          >
            {m.item.specs}
          </SectionTitle>
          <SpecList item={item} />
          {item.notes && (
            <>
              <SectionTitle>{m.item.notes}</SectionTitle>
              <p className="card p-4 whitespace-pre-wrap">{item.notes}</p>
            </>
          )}
        </>
      )}

      <p className="mt-6 text-xs text-muted">
        {[m.categories[item.category], m.priorities[item.priority], addedByName && m.item.addedBy(addedByName)]
          .filter(Boolean)
          .join(" · ")}
      </p>

      <div className="mt-6">
        <ConfirmButton
          label={m.item.delete}
          confirmLabel={m.item.deleteConfirm}
          onConfirm={async () => {
            const outcome = await deleteItem(item.id);
            if (outcome?.error) {
              setResult(outcome);
              return;
            }
            await revalidateData();
            router.replace(href("/"));
          }}
        />
      </div>
    </article>
  );
}

function Checks({ item, list }: { item: Item; list: List }) {
  const { m, href } = useI18n();
  const checks = runChecks(item, list.requirements);
  return (
    <>
      <SectionTitle>{m.item.checks}</SectionTitle>
      {checks.length === 0 ? (
        <p className="text-sm text-muted">{m.item.noChecks}</p>
      ) : (
        <ul className="card divide-y divide-border">
          {checks.map((check) => (
            <li key={check.key} className="flex gap-3 p-3">
              <CheckMark result={check.result} />
              <div>
                <p className="font-medium">{m.checks.names[check.key]}</p>
                <p className="text-sm text-muted">
                  {m.checks.explain[check.key][check.result] ?? m.checks.results[check.result]}{" "}
                  {check.result === "setup" && (
                    <Link href={href("/settings")} className="font-medium text-accent underline">
                      {m.nav.settings}
                    </Link>
                  )}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function specValue(specs: Specs, key: SpecKey, m: ReturnType<typeof useI18n>["m"]): string | null {
  const value = specs[key];
  if (value === undefined) return null;
  if (typeof value === "boolean") return value ? m.common.yes : m.common.no;
  if (key === "carSeatStandard" && value === "other") return m.spec.otherStandard;
  if (typeof value === "object" && value !== null && "lengthCm" in value) {
    return `${value.lengthCm} × ${value.widthCm} × ${value.heightCm}`;
  }
  return String(value);
}

function SpecList({ item }: { item: Item }) {
  const { m } = useI18n();
  const order = specKeysFor(item.category);
  const keys = [...order, ...SPEC_KEYS.filter((k) => !order.includes(k))];
  const rows = keys.map((key) => [key, specValue(item.specs, key, m)] as const).filter(([, v]) => v !== null);
  const manual = new Set(item.specs.manual ?? []);
  const highlights = item.specs.highlights ?? [];

  if (rows.length === 0 && highlights.length === 0) return <p className="text-sm text-muted">{m.item.noSpecs}</p>;

  return (
    <div className="card divide-y divide-border">
      {rows.length > 0 && (
        <dl className="divide-y divide-border">
          {rows.map(([key, value]) => (
            <div key={key} className="flex justify-between gap-4 p-3 text-sm">
              <dt className="text-muted">{m.spec[key]}</dt>
              <dd className="text-right font-medium">
                {value}
                {manual.has(key) && <span className="block text-xs font-normal text-muted">{m.item.manualMark}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {highlights.length > 0 && (
        <div className="p-3">
          <p className="mb-1 text-sm font-medium">{m.item.highlights}</p>
          <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted">
            {highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
