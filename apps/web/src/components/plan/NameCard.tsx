"use client";

import { useState } from "react";
import { DISPLAY_NAME_MAX_LENGTH } from "@wydolni/data/profile";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { useSave } from "@/components/ui/useSave";
import { repos, useLocalData } from "./data";
import { profileName } from "./profile-name-schema";
import { Loading, SectionTitle } from "./ui";

/** The name the other side of a coach link sees. Saved on its own: a coach needs no level or age form for it. */
export function NameCard() {
  const { data, error, reload } = useLocalData(async () => ({ name: (await repos().profile.get())?.display_name ?? "" }));
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle>{t("plan.profile.name.title")}</SectionTitle>
      {error ? <Loading text={t("common.loading")} error onRetry={reload} /> : <NameForm key={data ? "ready" : "loading"} name={data?.name ?? null} />}
    </Card>
  );
}

/** `name` null = still loading: the field keeps its place but cannot be saved over. */
function NameForm({ name }: { name: string | null }) {
  const [value, setValue] = useState(name ?? "");
  const [tooLong, setTooLong] = useState(false);
  const [saved, setSaved] = useState(false);
  const saving = useSave();
  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const parsed = profileName.safeParse(value);
        setSaved(false);
        setTooLong(!parsed.success);
        if (!parsed.success) return focusInvalidSoon(form);
        if (!(await saving.run(() => repos().profile.save({ displayName: parsed.data })))) return;
        setValue(parsed.data ?? "");
        setSaved(true);
      }}
    >
      <Field
        label={t("plan.profile.name.label")}
        hint={t("plan.profile.name.hint")}
        autoComplete="given-name"
        value={value}
        disabled={name === null}
        error={tooLong ? t("plan.profile.name.tooLong", { max: DISPLAY_NAME_MAX_LENGTH }) : undefined}
        onChange={(e) => {
          setValue(e.target.value);
          setTooLong(false);
          setSaved(false);
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={name === null || saving.busy}>
          {t("plan.profile.name.save")}
        </Button>
        {saving.error ? (
          <p className="text-md text-bad" role="alert">
            {t("common.saveError")}
          </p>
        ) : null}
        {saved ? (
          <p className="text-md text-ok" role="status">
            {t("plan.profile.saved")}
          </p>
        ) : null}
      </div>
    </form>
  );
}
