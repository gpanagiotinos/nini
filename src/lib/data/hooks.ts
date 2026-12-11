"use client";

import useSWR, { mutate } from "swr";
import type { FormState } from "@/app/actions/form-state";
import { getBase, getItem, getItems } from "./queries";

/** The user, the current list and its members. */
export function useBase() {
  return useSWR(["base"], () => getBase());
}

/** All items of a list, oldest first. */
export function useItems(listId: string | undefined) {
  return useSWR(listId ? ["items", listId] : null, ([, id]) => getItems(id));
}

/** One item. Null when it does not exist or is not on one of the user's lists. */
export function useItem(itemId: string | null) {
  return useSWR(itemId ? ["item", itemId] : null, ([, id]) => getItem(id));
}

/** Reloads every data key after a Server Action has changed data. */
export function revalidateData() {
  return mutate((key) => Array.isArray(key));
}

type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

/** Wraps a form Server Action so that the data reloads after it succeeds. */
export function withRevalidate(action: FormAction, after?: (result: FormState) => void): FormAction {
  return async (prev, formData) => {
    const result = await action(prev, formData);
    if (!result?.error) {
      await revalidateData();
      after?.(result);
    }
    return result;
  };
}
