"use client";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { useT } from "@/lib/i18n/LanguageProvider";
import { readPreference, setPreference, subscribeTheme, type ThemePreference } from "@/lib/ui/theme";

const options: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Match device" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** Light, dark, or following the device; the header's sky switch sets the same preference. */
export function AppearanceSetting() {
  const t = useT();
  const preference = useSyncExternalStore(subscribeTheme, readPreference, () => "system" as const);
  return (
    <section aria-labelledby="appearance-title">
      <h3 id="appearance-title">{t("Appearance")}</h3>
      <SlidingGroup segmented role="group" aria-labelledby="appearance-title">
        {options.map((option) => (
          <Button key={option.value} variant="secondary" aria-pressed={preference === option.value}
            onClick={() => setPreference(option.value)}>
            {t(option.label)}
          </Button>
        ))}
      </SlidingGroup>
    </section>
  );
}
