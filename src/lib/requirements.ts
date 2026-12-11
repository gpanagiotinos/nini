import { z } from "zod";
import { CATEGORIES } from "./catalog";

/**
 * Requirements of a list, stored in lists.requirements: the trunk size of the
 * car, budgets per category and rules for strollers and car seats. The checks
 * in checks.ts compare each item with them.
 */

const cm = z.number().positive().max(500);

export const requirementsSchema = z.object({
  /** Inside of the trunk: floor depth, width between the wheel arches, height of the opening. */
  trunk: z
    .object({ lengthCm: cm.optional(), widthCm: cm.optional(), heightCm: cm.optional() })
    .catch({}),
  strollerMaxWeightKg: z.number().positive().max(50).optional().catch(undefined),
  requireISize: z.boolean().catch(true),
  requireIsofix: z.boolean().catch(false),
  preferOnePieceFold: z.boolean().catch(true),
  currency: z.string().regex(/^[A-Z]{3}$/).catch("EUR"),
  budgets: z.partialRecord(z.enum(CATEGORIES), z.number().positive().max(100000)).catch({}),
});

export type Requirements = z.infer<typeof requirementsSchema>;

export const DEFAULT_REQUIREMENTS: Requirements = requirementsSchema.parse({});

/** Reads stored requirements. A field with an unexpected shape falls back to its default. */
export function parseRequirements(value: unknown): Requirements {
  const parsed = requirementsSchema.safeParse(value && typeof value === "object" ? value : {});
  return parsed.success ? parsed.data : DEFAULT_REQUIREMENTS;
}
