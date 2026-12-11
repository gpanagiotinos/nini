import type { ErrorKey, NoticeKey } from "@/i18n/messages";

/**
 * Result of a form Server Action. It holds dictionary keys, not texts, so the
 * form shows the message in the user's language. `email` carries the address
 * from the first sign-in step to the second, and `itemId` the new item.
 */
export type FormState = { error?: ErrorKey; message?: NoticeKey; email?: string; itemId?: string } | undefined;

/** The first validation issue as an error key. Schemas use error keys as their messages. */
export function firstIssue(error: { issues: { message: string }[] }): ErrorKey {
  return (error.issues[0]?.message as ErrorKey) ?? "generic";
}
