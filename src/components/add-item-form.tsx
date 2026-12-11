"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { addItem } from "@/app/actions/items";
import { withRevalidate } from "@/lib/data/hooks";
import { CATEGORIES } from "@/lib/catalog";
import { useI18n } from "@/i18n/client";
import { FormMessage, SubmitButton } from "./form-bits";

/**
 * Adds a product from a link, or by name only. After a link is read, the
 * item page opens, so the user can check what was read.
 */
export function AddItemForm() {
  const { m, href } = useI18n();
  const router = useRouter();
  const [withLink, setWithLink] = useState(true);
  const [state, action] = useActionState(
    withRevalidate(addItem, (result) => {
      if (!result?.itemId) return;
      const notice = result.message ? `&notice=${result.message}` : "";
      router.push(href(`/item?id=${result.itemId}${notice}`));
    }),
    undefined,
  );

  return (
    <form action={action} className="card space-y-3 p-4">
      <h2 className="font-semibold">{m.list.addTitle}</h2>
      {withLink ? (
        <input
          key="url"
          name="url"
          type="url"
          inputMode="url"
          required
          placeholder={m.list.linkPlaceholder}
          aria-label={m.list.linkPlaceholder}
          className="field"
        />
      ) : (
        <input
          key="title"
          name="title"
          required
          maxLength={200}
          placeholder={m.list.titlePlaceholder}
          aria-label={m.list.titlePlaceholder}
          className="field"
        />
      )}
      <div className="flex gap-2">
        <select name="category" aria-label={m.list.category} defaultValue="" className="field flex-1">
          <option value="">{withLink ? m.list.autoCategory : m.categories.other}</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {m.categories[c]}
            </option>
          ))}
        </select>
        <SubmitButton className="btn btn-primary shrink-0" pendingLabel={withLink ? m.common.pleaseWait : undefined}>
          {m.list.add}
        </SubmitButton>
      </div>
      <PendingHint show={withLink} />
      <FormMessage state={state?.itemId ? undefined : state} />
      <button type="button" onClick={() => setWithLink(!withLink)} className="text-sm font-medium text-accent underline">
        {withLink ? m.list.withoutLink : m.list.withLink}
      </button>
    </form>
  );
}

/** Reading a page takes several seconds, so the form says what is happening. */
function PendingHint({ show }: { show: boolean }) {
  const { pending } = useFormStatus();
  const { m } = useI18n();
  if (!show || !pending) return null;
  return (
    <p role="status" className="animate-pulse text-sm text-muted">
      {m.list.reading}
    </p>
  );
}
