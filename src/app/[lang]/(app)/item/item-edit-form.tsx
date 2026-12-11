"use client";

import { useActionState, useState } from "react";
import { updateItem } from "@/app/actions/items";
import { FormMessage, Label, SubmitButton } from "@/components/form-bits";
import { CATEGORIES, CHECKLIST, type Category, type ChecklistKey } from "@/lib/catalog";
import { withRevalidate } from "@/lib/data/hooks";
import { CAR_SEAT_STANDARDS, specKeysFor, type Dimensions, type SpecKey } from "@/lib/specs";
import type { Item } from "@/lib/types";
import { useI18n } from "@/i18n/client";

/**
 * Edit form of an item. It shows the specifications of the chosen category
 * only. The action keeps the stored values of the fields it does not receive.
 */
export function ItemEditForm({ item, onDone, onCancel }: { item: Item; onDone: () => void; onCancel: () => void }) {
  const { m } = useI18n();
  const [category, setCategory] = useState<Category>(item.category);
  const [state, action] = useActionState(withRevalidate(updateItem, onDone), undefined);
  const specKeys = specKeysFor(category);
  const entries = CHECKLIST.filter((e) => e.category === category);

  return (
    <form action={action} className="mt-7 space-y-4">
      <input type="hidden" name="id" value={item.id} />
      <Field label={m.item.title} name="title" defaultValue={item.title} required maxLength={200} />
      <Field label={m.item.url} name="url" type="url" defaultValue={item.url ?? ""} maxLength={2000} />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="category">{m.list.category}</Label>
          <select
            id="category"
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
            className="field"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {m.categories[c]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="priority">{m.item.priority}</Label>
          <select id="priority" name="priority" defaultValue={item.priority} className="field">
            <option value="must">{m.priorities.must}</option>
            <option value="nice">{m.priorities.nice}</option>
          </select>
        </div>
      </div>

      <div>
        <Label htmlFor="checklistKey">{m.item.checklistEntry}</Label>
        <select
          id="checklistKey"
          name="checklistKey"
          key={category}
          defaultValue={entries.some((e) => e.key === item.checklist_key) ? (item.checklist_key ?? "") : ""}
          className="field"
        >
          <option value="">{m.item.noChecklistEntry}</option>
          {entries.map((e) => (
            <option key={e.key} value={e.key}>
              {m.checklist.entries[e.key as ChecklistKey]}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <Field label={m.item.price} name="price" inputMode="decimal" defaultValue={item.price?.toString() ?? ""} />
        </div>
        <Field label={m.item.currency} name="currency" defaultValue={item.currency ?? ""} maxLength={3} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={m.item.brand} name="brand" defaultValue={item.brand ?? ""} maxLength={100} />
        <Field label={m.item.shop} name="shop" defaultValue={item.shop ?? ""} maxLength={100} />
      </div>

      <fieldset className="card space-y-4 p-4">
        <legend className="px-1 font-semibold">{m.item.specs}</legend>
        {specKeys.map((key) => (
          <SpecField key={key} specKey={key} item={item} />
        ))}
      </fieldset>

      <div>
        <Label htmlFor="notes">{m.item.notes}</Label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={2000}
          defaultValue={item.notes ?? ""}
          placeholder={m.item.notesPlaceholder}
          className="field"
        />
      </div>

      <FormMessage state={state?.message ? undefined : state} />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className="btn btn-secondary">
          {m.common.cancel}
        </button>
        <SubmitButton className="btn btn-primary">{m.common.save}</SubmitButton>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  ...input
}: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <input id={name} name={name} className="field" {...input} />
    </div>
  );
}

const DIMENSION_FIELDS = { foldedDimensions: "folded", dimensions: "dims" } as const;
const NUMBER_FIELDS = new Set<SpecKey>(["weightKg", "maxChildWeightKg"]);

function SpecField({ specKey, item }: { specKey: SpecKey; item: Item }) {
  const { m } = useI18n();
  const value = item.specs[specKey];

  if (specKey === "foldedDimensions" || specKey === "dimensions") {
    const prefix = DIMENSION_FIELDS[specKey];
    const dims = value as Dimensions | undefined;
    const sides = [
      ["l", m.spec.length, dims?.lengthCm],
      ["w", m.spec.width, dims?.widthCm],
      ["h", m.spec.height, dims?.heightCm],
    ] as const;
    return (
      <div>
        <p className="mb-1.5 text-sm font-medium text-muted">{m.spec[specKey]}</p>
        <div className="grid grid-cols-3 gap-2">
          {sides.map(([side, label, v]) => (
            <input
              key={side}
              name={`${prefix}_${side}`}
              inputMode="decimal"
              aria-label={`${m.spec[specKey]}: ${label}`}
              placeholder={label}
              defaultValue={v?.toString() ?? ""}
              className="field"
            />
          ))}
        </div>
      </div>
    );
  }

  if (NUMBER_FIELDS.has(specKey)) {
    return <Field label={m.spec[specKey]} name={specKey} inputMode="decimal" defaultValue={value?.toString() ?? ""} />;
  }

  if (specKey === "ageRange") {
    return <Field label={m.spec.ageRange} name="ageRange" maxLength={80} defaultValue={(value as string) ?? ""} />;
  }

  if (specKey === "carSeatStandard") {
    return (
      <div>
        <Label htmlFor={specKey}>{m.spec.carSeatStandard}</Label>
        <select id={specKey} name={specKey} defaultValue={(value as string) ?? ""} className="field">
          <option value="">{m.common.unknown}</option>
          {CAR_SEAT_STANDARDS.map((s) => (
            <option key={s} value={s}>
              {s === "other" ? m.spec.otherStandard : s}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div>
      <Label htmlFor={specKey}>{m.spec[specKey]}</Label>
      <select id={specKey} name={specKey} defaultValue={value === undefined ? "" : value ? "yes" : "no"} className="field">
        <option value="">{m.common.unknown}</option>
        <option value="yes">{m.common.yes}</option>
        <option value="no">{m.common.no}</option>
      </select>
    </div>
  );
}
