"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Bookmark, Check, ChevronDown, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { filterCharacterChoices, type CharacterChoice } from "@/lib/writing/character-options";
import type { WritingProgress } from "@/lib/progress/writing";
import type { StudyMarks } from "@/lib/progress/study-marks";
import { writingLabels, WritingLegend } from "@/components/progress/StudyProgress";

export function CharacterPicker({ choices, selected, onChoose, progress = {}, marks = {}, marksLoading = false, marksError = false }: {
  choices: CharacterChoice[];
  selected: CharacterChoice | null;
  onChoose: (choice: CharacterChoice) => void;
  progress?: WritingProgress;
  marks?: StudyMarks;
  marksLoading?: boolean;
  marksError?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [lesson, setLesson] = useState<number | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const options = useRef(new Map<string, HTMLButtonElement>());
  const id = useId();
  const filtered = useMemo(() => filterCharacterChoices(choices, query, lesson).filter((choice) => !flaggedOnly || marks[`character:${choice.character}`]?.flagged), [choices, query, lesson, flaggedOnly, marks]);
  const tabCharacter = filtered.find((choice) => choice.character === focused)?.character ??
    filtered.find((choice) => choice.character === selected?.character)?.character ?? filtered[0]?.character;

  function focusOption(index: number) {
    const choice = filtered[index];
    if (choice) {
      options.current.get(choice.character)?.focus();
      options.current.get(choice.character)?.scrollIntoView({ block: "nearest" });
    }
  }
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const index = filtered.findIndex((choice) => choice.character === focused);
    const next = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      ArrowDown: index + 4,
      ArrowUp: index - 4,
      Home: 0,
      End: filtered.length - 1,
    }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      focusOption(Math.min(filtered.length - 1, Math.max(0, next)));
    }
  }

  return (
    <Field label="Choose a source character" htmlFor="writing-character">
      <Popover open={open} onOpenChange={(value) => {
        setOpen(value);
        if (!value) { setQuery(""); setFocused(null); }
      }}>
        <PopoverTrigger asChild data-slot="button">
          <Button id="writing-character" variant="secondary" className="character-picker-trigger study-state" data-state={progress[selected?.character ?? ""] ?? "neutral"}>
            <span lang="zh-Hans">{selected?.character ?? "Choose a character"}</span>
            <ChevronDown size={18} aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="character-picker"
          align="center"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Choose a source character"
          onOpenAutoFocus={(event) => { event.preventDefault(); search.current?.focus(); }}
        >
          <div className="character-picker-heading">
            <h2>Find a character</h2>
            <Button variant="ghost" size="icon" aria-label="Close character picker" onClick={() => {
              setOpen(false); setQuery(""); setFocused(null);
            }}><X size={18} aria-hidden="true" /></Button>
          </div>
          <Field label="Search characters" htmlFor={`${id}-search`}>
            <InputGroup>
              <InputGroupInput
                id={`${id}-search`}
                ref={search}
                type="search"
                placeholder="Hanzi, pinyin, or English"
                autoComplete="off"
                spellCheck={false}
                maxLength={100}
                value={query}
                onChange={(event) => { setQuery(event.target.value); setFocused(null); }}
                onKeyDown={(event) => {
                  if (!event.nativeEvent.isComposing && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                    event.preventDefault();
                    focusOption(event.key === "ArrowDown" ? 0 : filtered.length - 1);
                  }
                }}
                aria-controls={`${id}-results`}
              />
              <InputGroupAddon><Search size={18} aria-hidden="true" /></InputGroupAddon>
            </InputGroup>
          </Field>
          <div className="character-picker-filter">
            <CheckboxField checked={flaggedOnly} disabled={marksLoading || marksError} onCheckedChange={(checked) => { setFlaggedOnly(checked === true); setFocused(null); }}>Flagged only</CheckboxField>
            <CheckboxField checked={lesson !== null} onCheckedChange={(checked) => {
              setLesson(checked === true ? 1 : null);
              setFocused(null);
            }}>Filter by lesson</CheckboxField>
            {lesson !== null ? (
              <Field label="Lesson" htmlFor={`${id}-lesson`}>
                <Select value={String(lesson)} onValueChange={(value) => {
                  setLesson(Number(value)); setFocused(null);
                }}>
                  <SelectTrigger id={`${id}-lesson`}><SelectValue /></SelectTrigger>
                  <SelectContent position="popper" align="start">
                    {[...new Set(choices.flatMap((choice) => choice.sources.map((source) => source.lesson_number)))].sort((a, b) => a - b).map((number) => (
                      <SelectItem key={number} value={String(number)}>Lesson {number}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : null}
          </div>
          <p className="character-picker-count small muted" role="status">
            {flaggedOnly && (marksLoading || marksError) ? "Reading saved flags…" : <>{filtered.length} {filtered.length === 1 ? "character" : "characters"}{lesson !== null ? ` · Lesson ${lesson}` : " · All lessons"}</>}
          </p>
          <div id={`${id}-results`} className="character-picker-grid" role="listbox" aria-label="Source characters" onKeyDown={navigate}>
            {filtered.map((choice) => (
              <Button
                key={choice.character}
                ref={(node) => {
                  if (node) options.current.set(choice.character, node);
                  else options.current.delete(choice.character);
                }}
                role="option"
                aria-selected={selected?.character === choice.character}
                aria-label={choice.character}
                aria-describedby={`${id}-${choice.character}-status`}
                tabIndex={choice.character === tabCharacter ? 0 : -1}
                variant="outline"
                className={`character-picker-option study-state${marks[`character:${choice.character}`]?.flagged ? " study-flagged" : ""}`}
                data-state={progress[choice.character] ?? "neutral"}
                onFocus={() => setFocused(choice.character)}
                onClick={() => { onChoose(choice); setOpen(false); setQuery(""); setFocused(null); }}
                title={[choice.sourceWord, choice.printedPinyin, choice.sources.find((source) => source.id === choice.sourceItemId)?.english].filter(Boolean).join(" · ")}
              >
                <span lang="zh-Hans">{choice.character}</span>
                <span id={`${id}-${choice.character}-status`} className="sr-only">{writingLabels[progress[choice.character] ?? "neutral"]}{marks[`character:${choice.character}`]?.flagged ? " · Flagged" : ""}</span>
                {selected?.character === choice.character ? <Check size={12} aria-hidden="true" /> : null}
                {marks[`character:${choice.character}`]?.flagged && <Bookmark className="character-flag-icon" size={12} fill="currentColor" aria-hidden="true" />}
              </Button>
            ))}
          </div>
          {!filtered.length && !(flaggedOnly && (marksLoading || marksError)) ? <p className="character-picker-empty">{flaggedOnly ? "No flagged characters match. Turn off Flagged only, change your search, or clear the lesson filter." : "No matching characters. Try another term or turn off the lesson filter."}</p> : null}
          {/* <p className="character-picker-note small muted">Pinyin and English match source words containing each character.</p> */}
          <WritingLegend />
        </PopoverContent>
      </Popover>
    </Field>
  );
}
