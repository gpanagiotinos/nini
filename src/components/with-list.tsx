"use client";

import { useActionState } from "react";
import { createList } from "@/app/actions/list";
import { useBase, withRevalidate } from "@/lib/data/hooks";
import type { Base } from "@/lib/data/queries";
import type { List } from "@/lib/types";
import { useI18n } from "@/i18n/client";
import { FormMessage, Label, SubmitButton } from "./form-bits";
import { Skeleton } from "./skeleton";

/**
 * Loads the user's list and renders the screen with it. A user without a list
 * sees the form that creates one instead.
 */
export function WithList({ children }: { children: (base: Base & { list: List }) => React.ReactNode }) {
  const base = useBase();
  if (base.error) throw base.error;
  if (!base.data) return <Skeleton blocks={3} />;
  if (!base.data.list) return <CreateList />;
  return children(base.data as Base & { list: List });
}

function CreateList() {
  const { m } = useI18n();
  const [state, action] = useActionState(withRevalidate(createList), undefined);
  return (
    <div className="py-6">
      <h1 className="text-2xl font-bold">{m.setup.title}</h1>
      <p className="mt-1 mb-6 text-muted">{m.setup.intro}</p>
      <form action={action} className="card space-y-4 p-5">
        <div>
          <Label htmlFor="listName">{m.setup.listName}</Label>
          <input id="listName" name="listName" required maxLength={80} defaultValue={m.setup.defaultListName} className="field" />
        </div>
        <div>
          <Label htmlFor="displayName">{m.setup.yourName}</Label>
          <input id="displayName" name="displayName" maxLength={60} autoComplete="given-name" className="field" />
          <p className="mt-1 text-xs text-muted">{m.setup.yourNameHint}</p>
        </div>
        <FormMessage state={state} />
        <SubmitButton>{m.setup.create}</SubmitButton>
      </form>
      <p className="mt-4 text-center text-sm text-muted">{m.setup.haveInvite}</p>
    </div>
  );
}
