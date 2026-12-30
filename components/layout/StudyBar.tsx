"use client";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/layout/Icon";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { useUrlDraft } from "@/lib/navigation/use-url-draft";
import { useLanguage, useT } from "@/lib/i18n/LanguageProvider";
import { loadBrowserSearch } from "@/lib/corpus/browser-search.client";
import { searchableAsYouType, typingPause } from "@/lib/corpus/search-language";
import { rememberSearch } from "@/lib/storage/recent-searches";

/** True when a key press lands in a place that takes typed text. */
function typingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/u.test(target.tagName) || target.closest("[contenteditable='true'], [role='textbox']") !== null;
}

/**
 * The rail's global search (from 760px). Submitting opens `/vocabulary?q=…`;
 * on the search page it drives that page's query in place. `/` focuses it from
 * anywhere outside a text field.
 */
export function HeaderSearch() {
  const t = useT();
  const { language } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const onSearch = pathname === "/vocabulary";
  const urlTerm = onSearch ? (params.get("q") ?? "") : "";
  const { draft: term, setDraft: setTerm, willWrite } = useUrlDraft(urlTerm);
  const [instant, setInstant] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  /** Focus means a search is coming: have it on this device by the first letter. */
  const prepare = () => void loadBrowserSearch(language).then(() => setInstant(true), () => {});
  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || typingTarget(event.target)) return;
      if (!field.current || field.current.offsetParent === null) return;
      event.preventDefault();
      field.current.focus();
      field.current.select();
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  function searchHref(value: string) {
    const next = new URLSearchParams(onSearch ? window.location.search : "");
    if (value.trim()) next.set("q", value.trim());
    else next.delete("q");
    next.delete("item");
    return `/vocabulary${next.size ? `?${next}` : ""}`;
  }
  // On the search page the results follow as you type, after a short pause.
  useEffect(() => {
    if (!onSearch || term.trim() === urlTerm.trim() || (term.trim() && !searchableAsYouType(term))) return;
    const timer = setTimeout(() => {
      willWrite(term.trim());
      window.history.replaceState(null, "", searchHref(term));
    }, typingPause(instant));
    return () => clearTimeout(timer);
    // searchHref reads the live URL; the effect only needs the typed term.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSearch, term, urlTerm, instant, willWrite]);
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    rememberSearch(term);
    if (onSearch) window.history.pushState(null, "", searchHref(term));
    else router.push(searchHref(term));
  }
  return (
    <form role="search" className="study-bar-search" onSubmit={submit} aria-label={t("Search the textbook")}>
      <InputGroup data-size="compact">
        <InputGroupAddon>
          <Icon name="search" size={18} />
        </InputGroupAddon>
        <InputGroupInput
          ref={field}
          type="search"
          name="q"
          value={term}
          onFocus={prepare}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={t("Search")}
          aria-label={t("Search words, grammar, sentences")}
          aria-keyshortcuts="/"
          autoComplete="off"
          enterKeyHint="search"
        />
        <InputGroupAddon align="inline-end">
          <kbd className="key-hint" aria-hidden="true">/</kbd>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
