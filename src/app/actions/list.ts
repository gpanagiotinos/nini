"use server";

import { z } from "zod";
import { CATEGORIES } from "@/lib/catalog";
import { getCurrentList, getSession } from "@/lib/dal";
import { parseRequirements } from "@/lib/requirements";
import { firstIssue, type FormState } from "./form-state";

const name = z.string().trim().min(1, "titleRequired").max(80, "nameTooLong");
const memberName = z.string().trim().max(60, "nameTooLong");

export async function createList(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ listName: name, displayName: memberName })
    .safeParse({ listName: formData.get("listName"), displayName: formData.get("displayName") ?? "" });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const { supabase } = await getSession();
  const { error } = await supabase.rpc("create_list", {
    list_name: parsed.data.listName,
    member_name: parsed.data.displayName,
  });
  if (error) return { error: error.message.includes("list limit") ? "listLimit" : "saveFailed" };
  return { message: "saved" };
}

/** Joins the list of an invite link. Returns an error when the code is unknown. */
export async function joinList(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ code: z.string().regex(/^[0-9a-f]{32}$/, "generic"), displayName: memberName })
    .safeParse({ code: formData.get("code"), displayName: formData.get("displayName") ?? "" });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const { supabase } = await getSession();
  const { data, error } = await supabase.rpc("join_list", {
    code: parsed.data.code,
    member_name: parsed.data.displayName,
  });
  if (error || !data) return { error: "generic" };
  return { message: "saved" };
}

/** Reads an optional number from a form field. Empty means no value, and text that is not a number stays text. */
function optionalNumber(value: FormDataEntryValue | null): number | string | undefined {
  const text = String(value ?? "").trim().replace(",", ".");
  if (!text) return undefined;
  const n = Number(text);
  return Number.isFinite(n) ? n : text;
}

const positive = (max: number) => z.number("invalidNumber").positive("invalidNumber").max(max, "invalidNumber");

/**
 * The form is checked strictly. The stored value is read leniently
 * (parseRequirements), which would replace a wrong value with a default
 * without telling the user.
 */
const requirementsForm = z.object({
  trunk: z.object({
    lengthCm: positive(500).optional(),
    widthCm: positive(500).optional(),
    heightCm: positive(500).optional(),
  }),
  strollerMaxWeightKg: positive(50).optional(),
  requireISize: z.boolean(),
  requireIsofix: z.boolean(),
  preferOnePieceFold: z.boolean(),
  currency: z.string().regex(/^[A-Z]{3}$/, "generic"),
  budgets: z.partialRecord(z.enum(CATEGORIES), positive(100000)),
});

export async function saveRequirements(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, listId } = await getCurrentList();
  if (!listId) return { error: "noList" };

  const budgets: Record<string, number | string> = {};
  for (const category of CATEGORIES) {
    const value = optionalNumber(formData.get(`budget_${category}`));
    if (value !== undefined) budgets[category] = value;
  }
  const parsed = requirementsForm.safeParse({
    trunk: {
      lengthCm: optionalNumber(formData.get("trunkLength")),
      widthCm: optionalNumber(formData.get("trunkWidth")),
      heightCm: optionalNumber(formData.get("trunkHeight")),
    },
    strollerMaxWeightKg: optionalNumber(formData.get("strollerMaxWeight")),
    requireISize: formData.get("requireISize") === "on",
    requireIsofix: formData.get("requireIsofix") === "on",
    preferOnePieceFold: formData.get("preferOnePieceFold") === "on",
    currency: String(formData.get("currency") ?? "EUR").trim().toUpperCase(),
    budgets,
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  // JSON drops the undefined fields, so an emptied field is removed from the stored value.
  const requirements = parseRequirements(JSON.parse(JSON.stringify(parsed.data)));
  const { error } = await supabase.from("lists").update({ requirements }).eq("id", listId);
  if (error) return { error: "saveFailed" };
  return { message: "saved" };
}

export async function saveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ listName: name, displayName: memberName })
    .safeParse({ listName: formData.get("listName"), displayName: formData.get("displayName") ?? "" });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const { supabase, userId, listId } = await getCurrentList();
  if (!listId) return { error: "noList" };
  const [list, member] = await Promise.all([
    supabase.from("lists").update({ name: parsed.data.listName }).eq("id", listId),
    supabase
      .from("members")
      .update({ display_name: parsed.data.displayName || null })
      .eq("list_id", listId)
      .eq("user_id", userId),
  ]);
  if (list.error || member.error) return { error: "saveFailed" };
  return { message: "saved" };
}

/** Replaces the invite code, so an old link that was shared too widely stops working. */
export async function renewInviteLink(): Promise<FormState> {
  const { supabase, listId } = await getCurrentList();
  if (!listId) return { error: "noList" };
  const code = crypto.randomUUID().replaceAll("-", "");
  const { error } = await supabase.from("lists").update({ invite_code: code }).eq("id", listId);
  if (error) return { error: "saveFailed" };
  return { message: "linkRenewed" };
}
