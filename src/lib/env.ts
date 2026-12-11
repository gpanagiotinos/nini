import "server-only";
import { z } from "zod";

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  /** Without a key the app still reads the shop's product data, but no specifications. */
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  /** Page reads with the AI per user and day. */
  AI_DAILY_READS: z.coerce.number().int().positive().default(40),
});

let cached: z.infer<typeof schema> | undefined;

/** Server environment, validated on first use so a missing value fails with a clear message. */
export function env() {
  cached ??= schema.parse(process.env);
  return cached;
}
