"use client";

import type { SelfRating } from "@/lib/storage/db.client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const RATING_LABELS: Record<SelfRating, string> = {
  not_yet: "Not yet — needs more practice",
  almost: "Almost there",
  confident: "Confident",
};
function isRating(value: string): value is SelfRating {
  return Object.hasOwn(RATING_LABELS, value);
}
/** Radix rejects empty item values; a blank rating stays unselected. */
const UNSELECTED_RATING = "__unselected__";

export function SelfRatingSelect({
  id,
  label,
  help,
  value,
  onChange,
}: {
  id: string;
  label: string;
  help: string;
  value: SelfRating | "";
  onChange: (value: SelfRating | "") => void;
}) {
  const t = useT();
  return (
    <Field label={label} htmlFor={id} helpId={`${id}-help`} help={help}>
      <Select
        value={value || UNSELECTED_RATING}
        onValueChange={(next) => onChange(isRating(next) ? next : "")}
      >
        <SelectTrigger id={id} aria-describedby={`${id}-help`}>
          <SelectValue placeholder={t("Choose a self-rating")} />
        </SelectTrigger>
        <SelectContent position="popper" align="start">
          <SelectItem value={UNSELECTED_RATING}><T>Choose a self-rating</T></SelectItem>
          {(Object.keys(RATING_LABELS) as SelfRating[]).map((rating) => (
            <SelectItem key={rating} value={rating}>
              <T>{RATING_LABELS[rating]}</T>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
