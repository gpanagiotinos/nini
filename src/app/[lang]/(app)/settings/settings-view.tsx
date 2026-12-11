"use client";

import { useActionState, useState, useSyncExternalStore, useTransition } from "react";
import { renewInviteLink, saveProfile, saveRequirements } from "@/app/actions/list";
import type { FormState } from "@/app/actions/form-state";
import { FormMessage, Label, SubmitButton } from "@/components/form-bits";
import { signOutAndReload } from "@/components/signed-in";
import { SectionTitle } from "@/components/skeleton";
import { WithList } from "@/components/with-list";
import { CATEGORIES } from "@/lib/catalog";
import { revalidateData, useBase, withRevalidate } from "@/lib/data/hooks";
import type { Base } from "@/lib/data/queries";
import type { List } from "@/lib/types";
import { LOCALES } from "@/i18n/config";
import { useI18n } from "@/i18n/client";

export function SettingsView() {
  const { m } = useI18n();
  return (
    <>
      <h1 className="text-2xl font-bold">{m.settings.title}</h1>
      <WithList>
        {(base) => (
          <>
            <RequirementsForm list={base.list} />
            <Sharing base={base} />
            <ProfileForm base={base} />
          </>
        )}
      </WithList>
      <Account />
    </>
  );
}

function NumberField({ label, name, value }: { label: string; name: string; value: number | undefined }) {
  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <input id={name} name={name} inputMode="decimal" defaultValue={value?.toString() ?? ""} className="field" />
    </div>
  );
}

function Toggle({ label, name, checked }: { label: string; name: string; checked: boolean }) {
  return (
    <label className="flex items-center gap-3">
      <input type="checkbox" name={name} defaultChecked={checked} className="size-5 accent-[var(--accent)]" />
      <span>{label}</span>
    </label>
  );
}

function RequirementsForm({ list }: { list: List }) {
  const { m } = useI18n();
  const [state, action] = useActionState(withRevalidate(saveRequirements), undefined);
  const req = list.requirements;

  return (
    <>
      <SectionTitle>{m.settings.requirements}</SectionTitle>
      <form action={action} className="card space-y-5 p-4">
        <p className="text-sm text-muted">{m.settings.requirementsIntro}</p>
        <fieldset>
          <legend className="font-medium">{m.settings.trunk}</legend>
          <p className="mb-2 text-xs text-muted">{m.settings.trunkHint}</p>
          <div className="grid grid-cols-3 gap-2">
            <NumberField label={m.settings.trunkLength} name="trunkLength" value={req.trunk.lengthCm} />
            <NumberField label={m.settings.trunkWidth} name="trunkWidth" value={req.trunk.widthCm} />
            <NumberField label={m.settings.trunkHeight} name="trunkHeight" value={req.trunk.heightCm} />
          </div>
        </fieldset>

        <NumberField label={m.settings.strollerMaxWeight} name="strollerMaxWeight" value={req.strollerMaxWeightKg} />

        <div className="space-y-3">
          <Toggle label={m.settings.preferOnePieceFold} name="preferOnePieceFold" checked={req.preferOnePieceFold} />
          <Toggle label={m.settings.requireISize} name="requireISize" checked={req.requireISize} />
          <Toggle label={m.settings.requireIsofix} name="requireIsofix" checked={req.requireIsofix} />
        </div>

        <fieldset>
          <legend className="font-medium">{m.settings.budgets}</legend>
          <p className="mb-2 text-xs text-muted">{m.settings.budgetsHint}</p>
          <div className="mb-3 w-28">
            <Label htmlFor="currency">{m.settings.currency}</Label>
            <input id="currency" name="currency" maxLength={3} defaultValue={req.currency} className="field uppercase" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {CATEGORIES.map((c) => (
              <NumberField key={c} label={m.categories[c]} name={`budget_${c}`} value={req.budgets[c]} />
            ))}
          </div>
        </fieldset>

        <FormMessage state={state} />
        <SubmitButton>{m.common.save}</SubmitButton>
      </form>
    </>
  );
}

const noop = () => () => {};

/** The page origin. The server render has none, and hydration fills it in. */
function useOrigin() {
  return useSyncExternalStore(noop, () => window.location.origin, () => "");
}

function Sharing({ base }: { base: Base & { list: List } }) {
  const { m, locale } = useI18n();
  const origin = useOrigin();
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<FormState>(undefined);
  const [pending, startTransition] = useTransition();
  const link = `${origin}/${locale}/join?code=${base.list.invite_code}`;

  return (
    <>
      <SectionTitle>{m.settings.sharing}</SectionTitle>
      <div className="card space-y-3 p-4">
        <p className="text-sm text-muted">{m.settings.sharingIntro}</p>
        <div className="flex gap-2">
          <input readOnly value={link} aria-label={m.settings.sharing} className="field min-w-0 flex-1 text-sm" />
          <button
            type="button"
            className="btn btn-primary shrink-0"
            onClick={async () => {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? m.common.copied : m.common.copy}
          </button>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const outcome = await renewInviteLink();
              setResult(outcome);
              if (!outcome?.error) await revalidateData();
            })
          }
          className="text-sm font-medium text-accent underline"
        >
          {pending ? m.common.working : m.settings.newLink}
        </button>
        <p className="text-xs text-muted">{m.settings.newLinkHint}</p>
        <FormMessage state={result} />

        <div>
          <p className="mb-1 font-medium">{m.settings.members}</p>
          <ul className="text-sm">
            {base.members.map((member) => (
              <li key={member.user_id}>
                {member.display_name ?? m.settings.partner}
                {member.user_id === base.userId && <span className="text-muted"> ({m.settings.you})</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

function ProfileForm({ base }: { base: Base & { list: List } }) {
  const { m } = useI18n();
  const [state, action] = useActionState(withRevalidate(saveProfile), undefined);
  const me = base.members.find((mem) => mem.user_id === base.userId);
  return (
    <>
      <SectionTitle>{m.settings.profile}</SectionTitle>
      <form action={action} className="card space-y-4 p-4">
        <div>
          <Label htmlFor="listName">{m.settings.listName}</Label>
          <input id="listName" name="listName" required maxLength={80} defaultValue={base.list.name} className="field" />
        </div>
        <div>
          <Label htmlFor="displayName">{m.settings.yourName}</Label>
          <input
            id="displayName"
            name="displayName"
            maxLength={60}
            defaultValue={me?.display_name ?? ""}
            className="field"
          />
        </div>
        <FormMessage state={state} />
        <SubmitButton>{m.common.save}</SubmitButton>
      </form>
    </>
  );
}

function Account() {
  const { m, locale, href } = useI18n();
  const base = useBase();
  return (
    <>
      <SectionTitle>{m.settings.language}</SectionTitle>
      <div className="flex gap-2">
        {LOCALES.map((l) => (
          <a
            key={l}
            href={`/${l}/settings`}
            lang={l}
            aria-current={l === locale ? "true" : undefined}
            className={`btn flex-1 ${l === locale ? "btn-primary" : "btn-secondary"}`}
          >
            {m.languages[l]}
          </a>
        ))}
      </div>
      <p className="mt-6 text-xs text-muted">{m.settings.aiNote}</p>
      {base.data && <p className="mt-6 text-sm text-muted">{m.settings.signedInAs(base.data.email)}</p>}
      <button type="button" onClick={() => signOutAndReload(href("/login"))} className="btn mt-2 w-full border border-border">
        {m.settings.signOut}
      </button>
    </>
  );
}
