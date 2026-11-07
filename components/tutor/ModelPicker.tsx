"use client";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useT } from "@/lib/i18n/LanguageProvider";
import { effortLabels, type Effort } from "@/lib/tutor/types";
import { useTutor } from "./TutorProvider";

export function ModelPicker() {
  const t = useT();
  const { providers, options, selected, selectModel, effort, setEffort, status } = useTutor();
  const groups = (providers ?? []).filter((provider) => options.some((option) => option.providerId === provider.id));
  return (
    <div className="flex items-center gap-2 border-b border-border bg-background px-3 py-2">
      <Select value={selected?.key} onValueChange={selectModel} disabled={!options.length || status === "streaming"}>
        <SelectTrigger className="tutor-select min-w-0 flex-1" aria-label={t("Model")}>
          <SelectValue placeholder={t("No model")} />
        </SelectTrigger>
        <SelectContent className="tutor-select-content" position="popper" align="start">
          {groups.map((provider) => (
            <SelectGroup key={provider.id}>
              <SelectLabel className="text-(length:--type-micro) font-semibold text-muted-foreground">{provider.label}</SelectLabel>
              {options
                .filter((option) => option.providerId === provider.id)
                .map((option) => (
                  <SelectItem key={option.key} value={option.key}>
                    {option.label}
                  </SelectItem>
                ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      <Select value={effort} onValueChange={(value) => setEffort(value as Effort)} disabled={!selected || status === "streaming"}>
        <SelectTrigger className="tutor-select tutor-effort flex-none" aria-label={t("Reasoning effort")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="tutor-select-content" position="popper" align="end">
          <SelectGroup>
            <SelectLabel className="text-(length:--type-micro) font-semibold text-muted-foreground">{t("Reasoning effort")}</SelectLabel>
            {(selected?.efforts ?? ["auto"]).map((level) => (
              <SelectItem key={level} value={level}>
                {t(effortLabels[level])}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
