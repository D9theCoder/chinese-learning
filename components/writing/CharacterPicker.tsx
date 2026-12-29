"use client";

import {
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import { BookIcon, BookmarkIcon, CheckIcon, ChevronDownIcon, CloseIcon, SearchIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { filterCharacterChoices, type CharacterChoice } from "@/lib/writing/character-options";
import type { WritingProgress } from "@/lib/progress/writing";
import type { StudyMarks } from "@/lib/progress/study-marks";
import { writingLabels } from "@/components/progress/StudyProgress";
import { cn } from "cn";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { studyState } from "@/components/ui/study-state";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { lessonIdOf, lessonRank } from "@/lib/corpus/ids";
import { lessonLabel } from "@/lib/lessons/books";

const characterPickerClass =
  "flex flex-col z-[50] w-[min(400px,_calc(100vw_-_24px))] max-h-(--radix-popover-content-available-height) overflow-y-auto [overscroll-behavior:contain] pt-3 pb-3.5 px-4 border border-border rounded-(--radius) bg-card text-foreground [box-shadow:none] [&[data-slot='popover-content'][data-state]]:[animation:none]";

const characterPickerGridClass =
  "[--character-picker-row-height:max(52px,_calc(2.4rem_+_18px))] [--character-picker-row-gap:8px] max-h-80 min-h-[calc(var(--character-picker-row-height)_+_12px)] shrink overflow-y-auto [overscroll-behavior:contain] pt-0 pb-1.5 px-1.5 mt-1.5 -mb-1.5 -mx-1.5 [scrollbar-width:thin] [scrollbar-color:var(--scrollbar-thumb)_var(--surface)]";

const characterPickerRowClass =
  "absolute [inset:0_0_auto] grid [grid-template-columns:repeat(4,_minmax(0,_1fr))] [grid-auto-rows:var(--character-picker-row-height)] gap-(--character-picker-row-gap)";

const characterPickerRowSizerClass =
  "absolute h-(--character-picker-row-height) [visibility:hidden] pointer-events-none";

type CharacterGridHandle = { focusOption: (index: number) => void };

/** Window whole four-character rows; keyboard indices still cover every match. */
function CharacterGrid({
  choices,
  selected,
  progress,
  marks,
  id,
  onChoose,
  ref,
}: {
  choices: CharacterChoice[];
  selected: string | null;
  progress: WritingProgress;
  marks: StudyMarks;
  id: string;
  onChoose: (choice: CharacterChoice) => void;
  ref: Ref<CharacterGridHandle>;
}) {
  const t = useT();
  const grid = useRef<HTMLDivElement>(null);
  const rowSizer = useRef<HTMLDivElement>(null);
  const options = useRef(new Map<number, HTMLButtonElement>());
  const pendingFocus = useRef<number | null>(null);
  const positioned = useRef(false);
  const [focused, setFocused] = useState<string | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [geometry, setGeometry] = useState(() => ({ rowHeight: 52, gap: 8, height: 260, measured: false }));
  const stride = geometry.rowHeight + geometry.gap;
  const rowCount = Math.ceil(choices.length / 4);
  const firstRow = Math.max(0, Math.min(rowCount - 1, Math.floor(scrollTop / stride) - 2));
  const lastRow = Math.min(rowCount, Math.ceil((scrollTop + geometry.height) / stride) + 2);
  const focusedIndex = choices.findIndex((choice) => choice.character === focused);
  const selectedIndex = choices.findIndex((choice) => choice.character === selected);
  const tabIndex =
    focusedIndex >= 0
      ? focusedIndex
      : selectedIndex >= firstRow * 4 && selectedIndex < lastRow * 4
        ? selectedIndex
        : Math.min(choices.length - 1, Math.ceil(scrollTop / stride) * 4);
  const rows = Array.from({ length: lastRow - firstRow }, (_, index) => firstRow + index);
  // Keep the focused row mounted during pointer scrolling. Stable row keys also
  // preserve focus when that row moves into or out of the visible window.
  if (focusedIndex >= 0) {
    const row = Math.floor(focusedIndex / 4);
    if (row < firstRow) rows.unshift(row);
    else if (row >= lastRow) rows.push(row);
  }

  useLayoutEffect(() => {
    const node = grid.current;
    const sizer = rowSizer.current;
    if (!node || !sizer) return;
    const measure = () => {
      const rowHeight = sizer.getBoundingClientRect().height;
      const height = node.clientHeight;
      const gap = parseFloat(getComputedStyle(node).getPropertyValue("--character-picker-row-gap"));
      setGeometry((previous) =>
        previous.measured &&
        previous.rowHeight === rowHeight &&
        previous.height === height &&
        previous.gap === gap
          ? previous
          : { rowHeight, gap, height, measured: true },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    observer.observe(sizer);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!geometry.measured || positioned.current || !grid.current) return;
    positioned.current = true;
    grid.current.scrollTop = Math.max(0, Math.floor(selectedIndex / 4) * stride);
    setScrollTop(grid.current.scrollTop);
  }, [geometry.measured, selectedIndex, stride]);
  useLayoutEffect(() => {
    if (pendingFocus.current === null) return;
    const node = options.current.get(pendingFocus.current);
    if (node) {
      pendingFocus.current = null;
      node.focus({ preventScroll: true });
    }
  });

  function focusOption(index: number) {
    const node = grid.current;
    const target = Math.min(choices.length - 1, Math.max(0, index));
    if (!node || !choices[target]) return;
    const top = Math.floor(target / 4) * stride;
    const bottom = top + geometry.rowHeight;
    if (top < node.scrollTop) node.scrollTop = top;
    else if (bottom > node.scrollTop + node.clientHeight - 12) {
      node.scrollTop = bottom - node.clientHeight + 12;
    }
    pendingFocus.current = target;
    setScrollTop(node.scrollTop);
    const option = options.current.get(target);
    if (option) {
      pendingFocus.current = null;
      option.focus({ preventScroll: true });
    }
  }
  useImperativeHandle(ref, () => ({ focusOption }));

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const next = {
      ArrowRight: focusedIndex + 1,
      ArrowLeft: focusedIndex - 1,
      ArrowDown: focusedIndex + 4,
      ArrowUp: focusedIndex - 4,
      Home: 0,
      End: choices.length - 1,
    }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      focusOption(next);
    }
  }

  return (
    <div
      ref={grid}
      id={`${id}-results`}
      className={cn(characterPickerGridClass, "character-picker-grid")}
      role="listbox"
      aria-label={t("Source characters")}
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      onKeyDown={navigate}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null);
      }}
    >
      <div className="relative" style={{ height: Math.max(0, rowCount * stride - geometry.gap) }}>
        <div ref={rowSizer} className={characterPickerRowSizerClass} aria-hidden="true" />
        {rows.map((row) => (
          <div
            key={row}
            className={characterPickerRowClass}
            style={{ transform: `translateY(${row * stride}px)` }}
          >
            {choices.slice(row * 4, row * 4 + 4).map((choice, offset) => {
              const index = row * 4 + offset;
              return (
                <Button
                  key={choice.character}
                  ref={(node) => {
                    if (node) options.current.set(index, node);
                    else options.current.delete(index);
                  }}
                  role="option"
                  aria-selected={selected === choice.character}
                  aria-label={choice.character}
                  aria-posinset={index + 1}
                  aria-setsize={choices.length}
                  aria-describedby={`${id}-${choice.character}-status`}
                  tabIndex={index === tabIndex ? 0 : -1}
                  variant="outline"
                  className={`${studyState()} [transition:background-color_var(--motion-feedback)_var(--motion-ease-out),_border-color_var(--motion-feedback)_var(--motion-ease-out),_color_var(--motion-feedback)_var(--motion-ease-out),_opacity_var(--motion-feedback)_var(--motion-ease-out)] character-picker-option study-state focus-visible:[outline:3px_solid_var(--focus)]! focus-visible:outline-offset-4!${marks[`character:${choice.character}`]?.flagged ? " study-flagged" : ""}`}
                  data-state={progress[choice.character] ?? "neutral"}
                  onFocus={() => setFocused(choice.character)}
                  onClick={() => onChoose(choice)}
                  title={[
                    choice.sourceWord,
                    choice.printedPinyin,
                    choice.sources.find((source) => source.id === choice.sourceItemId)?.english,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                >
                  <span lang="zh-Hans">{choice.character}</span>
                  <span id={`${id}-${choice.character}-status`} className="sr-only">
                    {writingLabels[progress[choice.character] ?? "neutral"]}
                    {marks[`character:${choice.character}`]?.flagged ? " · Flagged" : ""}
                  </span>
                  {selected === choice.character ? <CheckIcon size={12} aria-hidden="true" /> : null}
                  {marks[`character:${choice.character}`]?.flagged && (
                    <BookmarkIcon
                      className="character-flag-icon"
                      size={12}
                      fill="currentColor"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CharacterPicker({
  choices,
  selected,
  onChoose,
  progress = {},
  marks = {},
  marksLoading = false,
  marksError = false,
}: {
  choices: CharacterChoice[];
  selected: CharacterChoice | null;
  onChoose: (choice: CharacterChoice) => void;
  progress?: WritingProgress;
  marks?: StudyMarks;
  marksLoading?: boolean;
  marksError?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [lesson, setLesson] = useState<string | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const options = useRef<CharacterGridHandle>(null);
  const id = useId();
  const filtered = useMemo(
    () =>
      filterCharacterChoices(choices, query, lesson).filter(
        (choice) => !flaggedOnly || marks[`character:${choice.character}`]?.flagged,
      ),
    [choices, query, lesson, flaggedOnly, marks],
  );

  const lessons = useMemo(
    () =>
      [...new Set(choices.flatMap((choice) => choice.sources.flatMap((source) => lessonIdOf(source.id) ?? [])))].sort(
        (a, b) => lessonRank(a) - lessonRank(b),
      ),
    [choices],
  );

  return (
    <Field label={t("Choose a source character")} htmlFor="writing-character">
      <Popover
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value) setQuery("");
        }}
      >
        <PopoverTrigger asChild data-slot="button">
          <Button
            id="writing-character"
            variant="secondary"
            className={cn(studyState(), "character-picker-trigger study-state")}
            data-state={progress[selected?.character ?? ""] ?? "neutral"}
          >
            <span lang="zh-Hans">{selected?.character ?? t("Choose a character")}</span>
            <ChevronDownIcon size={18} aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className={cn(characterPickerClass, "character-picker")}
          align="center"
          sideOffset={8}
          collisionPadding={12}
          aria-label={t("Choose a source character")}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            // Focusing the search field on open summons the virtual keyboard on
            // touch devices. Focus the heading there so the dialog is still
            // announced; the keyboard appears only when search is tapped.
            if (window.matchMedia("(pointer: coarse)").matches) heading.current?.focus();
            else search.current?.focus();
          }}
        >
          <div className="flex items-center justify-between gap-3 mb-1.5 character-picker-heading">
            <h2 ref={heading} tabIndex={-1}>
              <T>Find a character</T>
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("Close character picker")}
              onClick={() => {
                setOpen(false);
                setQuery("");
              }}
            >
              <CloseIcon size={18} aria-hidden="true" />
            </Button>
          </div>
          <div className="flex items-center gap-2 character-picker-search">
            <InputGroup>
              <InputGroupInput
                id={`${id}-search`}
                className="min-h-11!"
                aria-label={t("Search characters")}
                ref={search}
                type="search"
                placeholder={t("Hanzi, pinyin, English")}
                autoComplete="off"
                spellCheck={false}
                maxLength={100}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    !event.nativeEvent.isComposing &&
                    (event.key === "ArrowDown" || event.key === "ArrowUp")
                  ) {
                    event.preventDefault();
                    options.current?.focusOption(event.key === "ArrowDown" ? 0 : filtered.length - 1);
                  }
                }}
                aria-controls={`${id}-results`}
              />
              <InputGroupAddon>
                <SearchIcon size={18} aria-hidden="true" />
              </InputGroupAddon>
            </InputGroup>
            <Button
              variant={flaggedOnly ? "default" : "secondary"}
              size="icon"
              className="size-11"
              aria-pressed={flaggedOnly}
              aria-label={t("Flagged only")}
              title={t("Flagged only")}
              disabled={marksLoading || marksError}
              onClick={() => setFlaggedOnly((value) => !value)}
            >
              <BookmarkIcon size={18} fill={flaggedOnly ? "currentColor" : "none"} aria-hidden="true" />
            </Button>
            <Button
              variant={lesson !== null ? "default" : "secondary"}
              size="icon"
              className="size-11"
              aria-pressed={lesson !== null}
              aria-label={t("Filter by lesson")}
              title={t("Filter by lesson")}
              onClick={() => setLesson((value) => (value === null ? (lessons[0] ?? null) : null))}
            >
              <BookIcon size={18} aria-hidden="true" />
            </Button>
          </div>
          {lesson !== null ? (
            <Select
              value={lesson}
              onValueChange={(value) => {
                setLesson(value);
              }}
            >
              <SelectTrigger id={`${id}-lesson`} className="character-picker-lesson" aria-label={t("Lesson")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                {lessons.map((lessonId) => (
                  <SelectItem key={lessonId} value={lessonId}>
                    {lessonLabel(t, lessonId)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          {lesson === null ? (
            <p className="mt-1.5 mb-0 mx-0 character-picker-count small muted" role="status">
              {flaggedOnly && (marksLoading || marksError) ? (
                "Reading saved flags…"
              ) : (
                <>
                  <T params={{ count: filtered.length }}>{filtered.length === 1 ? "{count} character · All lessons" : "{count} characters · All lessons"}</T>
                </>
              )}
            </p>
          ) : null}
          <CharacterGrid
            key={`${lesson}:${flaggedOnly}:${query}`}
            ref={options}
            id={id}
            choices={filtered}
            selected={selected?.character ?? null}
            progress={progress}
            marks={marks}
            onChoose={(choice) => {
              onChoose(choice);
              setOpen(false);
              setQuery("");
            }}
          />
          {!filtered.length && !(flaggedOnly && (marksLoading || marksError)) ? (
            <StudyEmpty className="my-3.5 mx-0" role="status">
              <p>
                {flaggedOnly
                  ? t("No flagged characters match. Turn off Flagged only, change your search, or clear the lesson filter.")
                  : t("No matching characters. Try another term or turn off the lesson filter.")}
              </p>
            </StudyEmpty>
          ) : null}
          {/* <p className="mt-3.5 mb-0 mx-0 small muted">Pinyin and English match source words containing each character.</p> */}
        </PopoverContent>
      </Popover>
    </Field>
  );
}
