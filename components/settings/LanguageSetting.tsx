"use client";
import { Button } from "@/components/ui/button";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { SettingRow } from "@/components/ui/setting-row";
import { languages } from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

/** Interface language; the textbook corpus itself is never translated. */
export function LanguageSetting() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <SettingRow label={t("Language")} hint={t("Interface language; the textbook itself is not translated.")} labelId="language-title">
      <SlidingGroup segmented data-size="sm" role="group" aria-labelledby="language-title">
        {languages.map((option) => (
          <Button key={option.code} variant="secondary" lang={option.code}
            aria-pressed={language === option.code} onClick={() => setLanguage(option.code)}>
            {option.label}
          </Button>
        ))}
      </SlidingGroup>
    </SettingRow>
  );
}
