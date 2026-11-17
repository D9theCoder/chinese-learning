"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/layout/Icon";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/lib/i18n/LanguageProvider";

/**
 * The find bar of the Word list and Grammar pages: one search field that stays
 * under the header while the list scrolls, and every filter behind one button
 * at its end (the Search page's pattern). `filters` is the popover's content;
 * `active` marks the button when a filter is set.
 */
export function PaperFind({
  label,
  placeholder,
  value,
  onChange,
  filters,
  active,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** The popover's content; a function receives `close` to dismiss it after an action. */
  filters: ReactNode | ((close: () => void) => ReactNode);
  active: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <form role="search" onSubmit={(event) => event.preventDefault()} className="paper-find" aria-label={label}>
      <InputGroup data-size="search" className="min-w-0 flex-1">
        <InputGroupAddon>
          <Icon name="search" size={20} />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={100}
          aria-label={label}
          placeholder={placeholder}
          autoComplete="off"
          enterKeyHint="search"
        />
      </InputGroup>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="icon" aria-label={t("Filters")} className="paper-find-filters" data-active={active ? "" : undefined}>
            <Icon name="filters" size={20} />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="paper-find-panel" aria-label={t("Filters")}>
          {typeof filters === "function" ? filters(() => setOpen(false)) : filters}
        </PopoverContent>
      </Popover>
    </form>
  );
}
