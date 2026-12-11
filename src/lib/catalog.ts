/**
 * Categories of the wishlist and the newborn checklist. The texts are in the
 * dictionaries (src/i18n/messages), under categories and checklist.
 */

export const CATEGORIES = [
  "stroller",
  "car_seat",
  "sleeping",
  "changing",
  "bathing",
  "feeding",
  "clothing",
  "health",
  "carrier",
  "other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);
}

export type Priority = "must" | "nice";

/** One entry of the newborn checklist. An item covers it through items.checklist_key. */
export type ChecklistEntry = { key: string; category: Category; priority: Priority };

export const CHECKLIST = [
  { key: "stroller", category: "stroller", priority: "must" },
  { key: "car_seat", category: "car_seat", priority: "must" },
  { key: "crib", category: "sleeping", priority: "must" },
  { key: "mattress", category: "sleeping", priority: "must" },
  { key: "fitted_sheets", category: "sleeping", priority: "must" },
  { key: "sleeping_bag", category: "sleeping", priority: "must" },
  { key: "baby_monitor", category: "sleeping", priority: "nice" },
  { key: "changing_unit", category: "changing", priority: "must" },
  { key: "pad_covers", category: "changing", priority: "must" },
  { key: "diapers", category: "changing", priority: "must" },
  { key: "wipes", category: "changing", priority: "must" },
  { key: "rash_cream", category: "changing", priority: "must" },
  { key: "diaper_bin", category: "changing", priority: "nice" },
  { key: "changing_bag", category: "changing", priority: "must" },
  { key: "bath_tub", category: "bathing", priority: "must" },
  { key: "bath_thermometer", category: "bathing", priority: "must" },
  { key: "hooded_towels", category: "bathing", priority: "must" },
  { key: "baby_wash", category: "bathing", priority: "must" },
  { key: "nail_clippers", category: "bathing", priority: "must" },
  { key: "brush", category: "bathing", priority: "nice" },
  { key: "nursing_pillow", category: "feeding", priority: "nice" },
  { key: "breast_pump", category: "feeding", priority: "nice" },
  { key: "bottles", category: "feeding", priority: "must" },
  { key: "bottle_brush", category: "feeding", priority: "must" },
  { key: "sterilizer", category: "feeding", priority: "nice" },
  { key: "burp_cloths", category: "feeding", priority: "must" },
  { key: "pacifiers", category: "feeding", priority: "nice" },
  { key: "bodysuits", category: "clothing", priority: "must" },
  { key: "sleepsuits", category: "clothing", priority: "must" },
  { key: "hats_socks", category: "clothing", priority: "must" },
  { key: "outerwear", category: "clothing", priority: "must" },
  { key: "detergent", category: "clothing", priority: "must" },
  { key: "thermometer", category: "health", priority: "must" },
  { key: "nasal_aspirator", category: "health", priority: "must" },
  { key: "saline", category: "health", priority: "must" },
  { key: "room_thermometer", category: "health", priority: "nice" },
  { key: "carrier", category: "carrier", priority: "nice" },
] as const satisfies readonly ChecklistEntry[];

export type ChecklistKey = (typeof CHECKLIST)[number]["key"];

export const CHECKLIST_KEYS = CHECKLIST.map((e) => e.key) as ChecklistKey[];

export function isChecklistKey(value: unknown): value is ChecklistKey {
  return typeof value === "string" && (CHECKLIST_KEYS as string[]).includes(value);
}

export const STATUSES = ["wanted", "bought", "gift"] as const;
export type ItemStatus = (typeof STATUSES)[number];
