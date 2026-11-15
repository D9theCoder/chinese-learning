"use client";
import { SearchIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { Input } from "@/components/ui/input";
import { LabeledField } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { T } from "@/components/ui/T";
import { WritingStatusKey } from "@/components/progress/StudyProgress";
import { useT } from "@/lib/i18n/LanguageProvider";
import { text } from "@/lib/corpus/content";
import type { ExpressOverview } from "@/lib/express/types";
import { cn } from "cn";
import type { ReactNode } from "react";
import { expressControlsClass } from "./express-shared";
import type { ExpressMaterial } from "./use-express-material";

/** The collapsible chapter/book/search/flag filter strip above a material list. */
export function MaterialToolbar({
  material,
  overview,
  children,
}: {
  material: ExpressMaterial;
  overview: ExpressOverview;
  children?: ReactNode;
}) {
  const t = useT();
  const {
    branch,
    book,
    bookId,
    chapterNumber,
    search,
    router,
    pathname,
    query,
    setQuery,
    setCursor,
    flaggedOnly,
    setFlaggedOnly,
    study,
    updateFilter,
  } = material;
  return (
    <div className="relative express-material-tools">
      <details className="[border-block:1px_solid_var(--border)] py-1 express-tools">
        <summary>
          <T>Find and filter</T>
          <span className="font-normal small muted">
            {[
              search.get("q") ? `“${search.get("q")}”` : "",
              branch === "grammar" && chapterNumber ? t("Chapter {number}", { number: chapterNumber }) : "",
              flaggedOnly ? t("Flagged only") : "",
            ]
              .filter(Boolean)
              .join(" · ") || t("no filters")}
          </span>
        </summary>
        <div className={cn(expressControlsClass, "express-controls")}>
          {branch !== "topics" && book && (
            <LabeledField label={t("Chapter")} htmlFor="express-chapter">
              <Select
                value={String(chapterNumber ?? "all")}
                onValueChange={(value) => {
                  if (branch === "words") router.push(`/express/words/${bookId}/${value}`);
                  else updateFilter("lesson", value);
                }}
              >
                <SelectTrigger id="express-chapter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {branch === "grammar" && <SelectItem value="all"><T>All chapters</T></SelectItem>}
                  {book.chapters.map((chapter) => (
                    <SelectItem key={chapter.lessonId} value={String(chapter.lessonNumber)}>
                      <T>Chapter</T> {chapter.lessonNumber} · {text(chapter.title.zh)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </LabeledField>
          )}
          {branch === "grammar" && overview.books.length > 1 && (
            <LabeledField label={t("Book")} htmlFor="express-book">
              <Select value={bookId} onValueChange={(value) => updateFilter("book", value)}>
                <SelectTrigger id="express-book">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {overview.books.map((book) => (
                    <SelectItem key={book.id} value={book.id}>
                      {book.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </LabeledField>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              updateFilter("q", query);
            }}
          >
            <LabeledField
              label={branch === "words" ? t("Find in this chapter") : t("Find in this collection")}
              htmlFor="express-query"
            >
              <div className="flex gap-2 min-w-0 express-search">
                <Input
                  id="express-query"
                  maxLength={100}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("Hanzi, pinyin, or English")}
                />
                <Button variant="secondary" type="submit" aria-label={t("Search this collection")}>
                  <SearchIcon size={18} aria-hidden="true" />
                </Button>
              </div>
            </LabeledField>
          </form>
          {(search.get("q") || flaggedOnly) && (
            <Button
              variant="secondary"
              onClick={() => {
                const next = new URLSearchParams(search);
                next.delete("q");
                next.delete("flagged");
                setQuery("");
                setCursor(null);
                router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
              }}
            >
              <T>Clear filters</T>
            </Button>
          )}
          <CheckboxField
            checked={flaggedOnly}
            disabled={study.isLoading || Boolean(study.error)}
            onCheckedChange={(checked) => setFlaggedOnly(checked === true)}
          >
            <T>Flagged only</T>
          </CheckboxField>
          {branch === "words" && <WritingStatusKey />}
        </div>
      </details>
      {children}
    </div>
  );
}
