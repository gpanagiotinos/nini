import { z } from "zod";
import { CATEGORIES, type Category } from "./catalog";

/**
 * Specifications of a product, stored in items.specs. Every field is optional,
 * because shops publish different details. The checks in checks.ts only use
 * these fields, so a value entered by a member counts the same as one read by
 * the AI. `manual` lists the fields a member entered, which a new page read
 * does not overwrite.
 */

const cm = z.number().positive().max(500);

export const dimensionsSchema = z.object({
  lengthCm: cm,
  widthCm: cm,
  heightCm: cm,
});
export type Dimensions = z.infer<typeof dimensionsSchema>;

export const CAR_SEAT_STANDARDS = ["i-Size", "R44", "other"] as const;

export const specFields = {
  foldedDimensions: dimensionsSchema,
  dimensions: dimensionsSchema,
  weightKg: z.number().positive().max(200),
  onePieceFold: z.boolean(),
  oneHandFold: z.boolean(),
  removableWheels: z.boolean(),
  carrycotIncluded: z.boolean(),
  carSeatIncluded: z.boolean(),
  carSeatStandard: z.enum(CAR_SEAT_STANDARDS),
  isofix: z.boolean(),
  maxChildWeightKg: z.number().positive().max(100),
  ageRange: z.string().max(80),
};

export type SpecKey = keyof typeof specFields;
export const SPEC_KEYS = Object.keys(specFields) as SpecKey[];

export type Specs = {
  foldedDimensions?: Dimensions;
  dimensions?: Dimensions;
  weightKg?: number;
  onePieceFold?: boolean;
  oneHandFold?: boolean;
  removableWheels?: boolean;
  carrycotIncluded?: boolean;
  carSeatIncluded?: boolean;
  carSeatStandard?: (typeof CAR_SEAT_STANDARDS)[number];
  isofix?: boolean;
  maxChildWeightKg?: number;
  ageRange?: string;
  /** Other specifications from the page, as short "name: value" texts. */
  highlights?: string[];
  manual?: SpecKey[];
};

/** Reads stored specifications and drops any field that does not have the expected shape. */
export function parseSpecs(value: unknown): Specs {
  if (!value || typeof value !== "object") return {};
  const input = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of SPEC_KEYS) {
    const parsed = specFields[key].safeParse(input[key]);
    if (parsed.success) out[key] = parsed.data;
  }
  const highlights = z.array(z.string().max(160)).max(10).safeParse(input.highlights);
  if (highlights.success && highlights.data.length > 0) out.highlights = highlights.data;
  if (Array.isArray(input.manual)) out.manual = input.manual.filter((k): k is SpecKey => SPEC_KEYS.includes(k));
  return out as Specs;
}

/**
 * Merges newly read specifications into stored ones. Fields a member entered
 * stay. Fields the new read did not find keep their old value.
 */
export function mergeSpecs(stored: Specs, read: Specs): Specs {
  const manual = new Set(stored.manual ?? []);
  const out: Record<string, unknown> = { ...stored };
  for (const key of SPEC_KEYS) {
    if (manual.has(key)) continue;
    if (read[key] !== undefined) out[key] = read[key];
  }
  if (read.highlights?.length) out.highlights = read.highlights;
  return out as Specs;
}

/** What the AI returns for a product page. All fields are nullable, because a page may not mention them. */
export const aiProductSchema = z.object({
  title: z.string().nullable(),
  brand: z.string().nullable(),
  price: z.number().nullable(),
  currency: z.string().nullable(),
  category: z.enum(CATEGORIES).nullable(),
  checklistKey: z.string().nullable(),
  foldedDimensionsCm: z.object({ length: z.number(), width: z.number(), height: z.number() }).nullable(),
  dimensionsCm: z.object({ length: z.number(), width: z.number(), height: z.number() }).nullable(),
  weightKg: z.number().nullable(),
  onePieceFold: z.boolean().nullable(),
  oneHandFold: z.boolean().nullable(),
  removableWheels: z.boolean().nullable(),
  carrycotIncluded: z.boolean().nullable(),
  carSeatIncluded: z.boolean().nullable(),
  carSeatStandard: z.enum(CAR_SEAT_STANDARDS).nullable(),
  isofix: z.boolean().nullable(),
  maxChildWeightKg: z.number().nullable(),
  ageRange: z.string().nullable(),
  highlights: z.array(z.string()).nullable(),
});
export type AiProduct = z.infer<typeof aiProductSchema>;

/** Turns the AI answer into specifications. Values outside sensible ranges are dropped. */
export function specsFromAi(ai: AiProduct): Specs {
  const dims = (d: AiProduct["foldedDimensionsCm"]) =>
    d ? { lengthCm: d.length, widthCm: d.width, heightCm: d.height } : undefined;
  return parseSpecs({
    foldedDimensions: dims(ai.foldedDimensionsCm),
    dimensions: dims(ai.dimensionsCm),
    weightKg: ai.weightKg ?? undefined,
    onePieceFold: ai.onePieceFold ?? undefined,
    oneHandFold: ai.oneHandFold ?? undefined,
    removableWheels: ai.removableWheels ?? undefined,
    carrycotIncluded: ai.carrycotIncluded ?? undefined,
    carSeatIncluded: ai.carSeatIncluded ?? undefined,
    carSeatStandard: ai.carSeatStandard ?? undefined,
    isofix: ai.isofix ?? undefined,
    maxChildWeightKg: ai.maxChildWeightKg ?? undefined,
    ageRange: ai.ageRange?.slice(0, 80) ?? undefined,
    highlights: ai.highlights?.map((h) => h.slice(0, 160)).slice(0, 10),
  });
}

/** The specifications that matter for a category, in display order. */
export function specKeysFor(category: Category): SpecKey[] {
  if (category === "stroller") {
    return [
      "foldedDimensions",
      "dimensions",
      "weightKg",
      "onePieceFold",
      "oneHandFold",
      "removableWheels",
      "carrycotIncluded",
      "carSeatIncluded",
      "carSeatStandard",
      "maxChildWeightKg",
      "ageRange",
    ];
  }
  if (category === "car_seat") return ["carSeatStandard", "isofix", "weightKg", "maxChildWeightKg", "ageRange", "dimensions"];
  return ["dimensions", "weightKg", "ageRange"];
}
