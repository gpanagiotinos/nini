import type { ErrorKey, NoticeKey } from "@/i18n/messages";

/**
 * Result of a form Server Action. It holds dictionary keys, not texts, so the
 * form shows the message in the user's language. `itemId` is the id of a new item.
 */
export type FormState = { error?: ErrorKey; message?: NoticeKey; itemId?: string } | undefined;

/** The first validation issue as an error key. Schemas use error keys as their messages. */
export function firstIssue(error: { issues: { message: string }[] }): ErrorKey {
  return (error.issues[0]?.message as ErrorKey) ?? "generic";
}
