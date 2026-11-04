"use client";
import { Button } from "@/components/ui/button";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { languages } from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

/** Interface language; the textbook corpus itself is never translated. */
export function LanguageSetting() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <section aria-labelledby="language-title">
      <h3 id="language-title">{t("Language")}</h3>
      <SlidingGroup segmented role="group" aria-labelledby="language-title">
        {languages.map((option) => (
          <Button key={option.code} variant="secondary" lang={option.code}
            aria-pressed={language === option.code} onClick={() => setLanguage(option.code)}>
            {option.label}
          </Button>
        ))}
      </SlidingGroup>
    </section>
  );
}
