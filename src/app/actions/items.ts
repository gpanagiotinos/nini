"use server";

import { z } from "zod";
import { CATEGORIES, CHECKLIST, STATUSES, isCategory, isChecklistKey, type ChecklistKey } from "@/lib/catalog";
import { getCurrentList, getSession } from "@/lib/dal";
import { env } from "@/lib/env";
import { isAllowedUrl } from "@/lib/page/address";
import { readProduct } from "@/lib/read-product";
import { CAR_SEAT_STANDARDS, SPEC_KEYS, mergeSpecs, parseSpecs, type SpecKey, type Specs } from "@/lib/specs";
import { getActionLocale } from "@/i18n/server";
import { messagesFor } from "@/i18n/messages";
import { firstIssue, type FormState } from "./form-state";

type Supabase = Awaited<ReturnType<typeof getSession>>["supabase"];

function parseLink(value: FormDataEntryValue | null): URL | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    return isAllowedUrl(url) && url.href.length <= 2000 ? url : null;
  } catch {
    return null;
  }
}

/**
 * Takes one AI page read from the daily limit of the list. Without an API key
 * the AI is off and nothing is counted.
 */
async function allowAi(supabase: Supabase, listId: string): Promise<{ useAi: boolean; limited: boolean }> {
  const { GEMINI_API_KEY, AI_DAILY_READS } = env();
  if (!GEMINI_API_KEY) return { useAi: false, limited: false };
  const { data, error } = await supabase.rpc("use_ai_read", { lid: listId, max_reads: AI_DAILY_READS });
  if (error) return { useAi: false, limited: false };
  return { useAi: data === true, limited: data !== true };
}

/**
 * Adds an item from a product link, or by name only. With a link the server
 * reads the page first, which takes a few seconds. The form shows a waiting
 * text meanwhile.
 */
export async function addItem(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, listId } = await getCurrentList();
  if (!listId) return { error: "noList" };

  const rawUrl = String(formData.get("url") ?? "").trim();
  const chosenCategory = formData.get("category");
  const category = isCategory(chosenCategory) ? chosenCategory : undefined;
  const chosenKey = formData.get("checklistKey");
  const checklistKey = isChecklistKey(chosenKey) ? chosenKey : undefined;

  if (!rawUrl) {
    const title = z.string().trim().min(1, "titleRequired").max(200, "nameTooLong").safeParse(formData.get("title") ?? "");
    if (!title.success) return { error: firstIssue(title.error) };
    const { data, error } = await supabase
      .from("items")
      .insert({ list_id: listId, title: title.data, category: category ?? "other", checklist_key: checklistKey ?? null })
      .select("id")
      .single();
    if (error) return { error: "saveFailed" };
    return { itemId: data.id };
  }

  const url = parseLink(rawUrl);
  if (!url) return { error: "invalidUrl" };

  const locale = await getActionLocale();
  const ai = await allowAi(supabase, listId);
  const read = await readProduct(url.href, { locale, useAi: ai.useAi });
  if (read.blocked) return { error: "blockedUrl" };

  const { data, error } = await supabase
    .from("items")
    .insert({
      list_id: listId,
      url: url.href,
      title: read.title ?? read.shop ?? url.hostname,
      category: category ?? read.category ?? "other",
      checklist_key: checklistKey ?? read.checklistKey ?? null,
      image_url: read.image ?? null,
      shop: read.shop ?? null,
      brand: read.brand ?? null,
      price: read.price ?? null,
      currency: read.currency ?? null,
      specs: read.specs,
      read_status: read.status,
      read_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) return { error: "saveFailed" };
  return { itemId: data.id, message: ai.limited ? "aiLimit" : undefined };
}

/** Reads the product page of an item again. Values a member entered stay. */
export async function readItemAgain(itemId: string): Promise<FormState> {
  const { supabase } = await getSession();
  const { data: item, error } = await supabase
    .from("items")
    .select("id, list_id, url, specs, image_url, brand, price, currency, shop")
    .eq("id", itemId)
    .maybeSingle();
  if (error || !item) return { error: "generic" };
  const url = parseLink(item.url);
  if (!url) return { error: "invalidUrl" };

  const locale = await getActionLocale();
  const ai = await allowAi(supabase, item.list_id);
  const read = await readProduct(url.href, { locale, useAi: ai.useAi });
  if (read.blocked) return { error: "blockedUrl" };
  const stored = parseSpecs(item.specs);
  const manual = new Set(stored.manual ?? []);

  const { error: updateError } = await supabase
    .from("items")
    .update({
      image_url: read.image ?? item.image_url,
      brand: read.brand ?? item.brand,
      shop: read.shop ?? item.shop,
      price: read.price ?? item.price,
      currency: read.price !== undefined ? (read.currency ?? null) : item.currency,
      specs: mergeSpecs(stored, read.specs),
      read_status: read.status === "failed" && manual.size > 0 ? "partial" : read.status,
      read_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", itemId);
  if (updateError) return { error: "saveFailed" };
  return { message: ai.limited ? "aiLimit" : "saved" };
}

export async function setItemStatus(itemId: string, status: string): Promise<FormState> {
  if (!(STATUSES as readonly string[]).includes(status)) return { error: "generic" };
  const { supabase } = await getSession();
  const { error } = await supabase
    .from("items")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", itemId);
  return error ? { error: "saveFailed" } : undefined;
}

export async function deleteItem(itemId: string): Promise<FormState> {
  const { supabase } = await getSession();
  const { error } = await supabase.from("items").delete().eq("id", itemId);
  return error ? { error: "saveFailed" } : undefined;
}

/** Adds an item for a checklist entry, named after the entry in the user's language. */
export async function addChecklistItem(key: string): Promise<FormState> {
  const entry = CHECKLIST.find((e) => e.key === key);
  if (!entry) return { error: "generic" };
  const { supabase, listId } = await getCurrentList();
  if (!listId) return { error: "noList" };
  const m = messagesFor(await getActionLocale());
  const { data, error } = await supabase
    .from("items")
    .insert({
      list_id: listId,
      title: m.checklist.entries[entry.key as ChecklistKey],
      category: entry.category,
      checklist_key: entry.key,
      priority: entry.priority,
    })
    .select("id")
    .single();
  if (error) return { error: "saveFailed" };
  return { itemId: data.id };
}

// Editing ----------------------------------------------------------------------

function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max, "nameTooLong")
    .transform((v) => v || null);
}

function optionalNumber(max: number) {
  return z
    .string()
    .trim()
    .transform((v) => v.replace(",", "."))
    .refine((v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= max), "invalidNumber")
    .transform((v) => (v === "" ? null : Number(v)));
}

const yesNo = z.enum(["", "yes", "no"]).transform((v) => (v === "" ? null : v === "yes"));

const itemForm = z.object({
  id: z.uuid("generic"),
  title: z.string().trim().min(1, "titleRequired").max(200, "nameTooLong"),
  url: z
    .string()
    .trim()
    .refine((v) => v === "" || parseLink(v) !== null, "invalidUrl")
    .transform((v) => (v === "" ? null : parseLink(v)!.href)),
  category: z.enum(CATEGORIES, "generic"),
  checklistKey: z.string().transform((v) => (isChecklistKey(v) ? v : null)),
  priority: z.enum(["must", "nice"], "generic"),
  price: optionalNumber(1000000),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || /^[A-Z]{3}$/.test(v), "generic")
    .transform((v) => v || null),
  brand: optionalText(100),
  shop: optionalText(100),
  notes: optionalText(2000),
  folded_l: optionalNumber(500),
  folded_w: optionalNumber(500),
  folded_h: optionalNumber(500),
  dims_l: optionalNumber(500),
  dims_w: optionalNumber(500),
  dims_h: optionalNumber(500),
  weightKg: optionalNumber(200),
  maxChildWeightKg: optionalNumber(100),
  ageRange: optionalText(80),
  onePieceFold: yesNo,
  oneHandFold: yesNo,
  removableWheels: yesNo,
  carrycotIncluded: yesNo,
  carSeatIncluded: yesNo,
  isofix: yesNo,
  carSeatStandard: z.enum(["", ...CAR_SEAT_STANDARDS]).transform((v) => v || null),
});

/** Form fields of each specification. The form shows only the fields that apply to the category. */
const SPEC_FORM_FIELDS: Record<SpecKey, string[]> = {
  foldedDimensions: ["folded_l", "folded_w", "folded_h"],
  dimensions: ["dims_l", "dims_w", "dims_h"],
  weightKg: ["weightKg"],
  onePieceFold: ["onePieceFold"],
  oneHandFold: ["oneHandFold"],
  removableWheels: ["removableWheels"],
  carrycotIncluded: ["carrycotIncluded"],
  carSeatIncluded: ["carSeatIncluded"],
  carSeatStandard: ["carSeatStandard"],
  isofix: ["isofix"],
  maxChildWeightKg: ["maxChildWeightKg"],
  ageRange: ["ageRange"],
};

function dimensions(l: number | null, w: number | null, h: number | null) {
  return l && w && h ? { lengthCm: l, widthCm: w, heightCm: h } : undefined;
}

/**
 * Saves the edit form of an item. A specification whose value changes is
 * marked as entered by a member, so a later page read keeps it. A
 * specification that the form did not show keeps its stored value.
 */
export async function updateItem(_prev: FormState, formData: FormData): Promise<FormState> {
  const fields: Record<string, string> = {};
  for (const key of Object.keys(itemForm.shape)) {
    const value = formData.get(key);
    fields[key] = typeof value === "string" ? value : "";
  }
  const parsed = itemForm.safeParse(fields);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const f = parsed.data;

  const { supabase } = await getSession();
  const { data: item, error } = await supabase.from("items").select("specs").eq("id", f.id).maybeSingle();
  if (error || !item) return { error: "generic" };
  const stored = parseSpecs(item.specs);

  const edited: Specs = parseSpecs({
    foldedDimensions: dimensions(f.folded_l, f.folded_w, f.folded_h),
    dimensions: dimensions(f.dims_l, f.dims_w, f.dims_h),
    weightKg: f.weightKg ?? undefined,
    maxChildWeightKg: f.maxChildWeightKg ?? undefined,
    ageRange: f.ageRange ?? undefined,
    onePieceFold: f.onePieceFold ?? undefined,
    oneHandFold: f.oneHandFold ?? undefined,
    removableWheels: f.removableWheels ?? undefined,
    carrycotIncluded: f.carrycotIncluded ?? undefined,
    carSeatIncluded: f.carSeatIncluded ?? undefined,
    isofix: f.isofix ?? undefined,
    carSeatStandard: f.carSeatStandard ?? undefined,
  });

  const manual = new Set<SpecKey>(stored.manual ?? []);
  const merged: Record<string, unknown> = {};
  for (const key of SPEC_KEYS) {
    const shown = SPEC_FORM_FIELDS[key].some((field) => formData.has(field));
    const value = shown ? edited[key] : stored[key];
    if (value !== undefined) merged[key] = value;
    if (shown && JSON.stringify(stored[key]) !== JSON.stringify(edited[key])) manual.add(key);
  }
  const specs: Specs = { ...merged, highlights: stored.highlights, manual: [...manual] };

  const { error: updateError } = await supabase
    .from("items")
    .update({
      title: f.title,
      url: f.url,
      category: f.category,
      checklist_key: f.checklistKey,
      priority: f.priority,
      price: f.price,
      currency: f.currency,
      brand: f.brand,
      shop: f.shop,
      notes: f.notes,
      specs,
      updated_at: new Date().toISOString(),
    })
    .eq("id", f.id);
  if (updateError) return { error: "saveFailed" };
  return { message: "saved" };
}
