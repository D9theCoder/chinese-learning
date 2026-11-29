"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";
import { useTutor } from "./TutorProvider";

/** The panel brings the Markdown renderer, so it is fetched only once someone reaches for the tutor. */
const loadPanel = () => import("./TutorPanel");
const preloadPanel = () => void loadPanel().catch(() => undefined);

/** The launcher seal and, when open, the tutor panel. Mounted once in the
 * app shell so a conversation survives navigation between pages. */
export function Tutor() {
  const t = useT();
  const { open, setOpen, toggle, prefs, status } = useTutor();
  const [panel, setPanel] = useState<Awaited<ReturnType<typeof loadPanel>> | null>(null);
  useEffect(() => {
    if (!open || panel) return;
    let current = true;
    loadPanel().then(
      (module) => {
        if (current) setPanel(module);
      },
      // The chunk did not arrive: close again, so the next press retries.
      () => {
        if (current) setOpen(false);
      },
    );
    return () => {
      current = false;
    };
  }, [open, panel, setOpen]);
  const launcher = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus());
  };
  const showLauncher = prefs.launcher || open;
  return (
    <>
      {showLauncher ? (
        <Button
          ref={launcher}
          // On a phone the launcher gives way to the panel, never to nothing while it loads.
          className={cn("tutor-launcher", open && panel && "max-md:hidden!")}
          aria-label={open ? t("Close the tutor") : t("Open the Chinese tutor")}
          aria-expanded={open}
          title={t("Chinese tutor (Ctrl+/)")}
          data-open={open || undefined}
          data-busy={status === "streaming" || undefined}
          onClick={toggle}
          onPointerEnter={preloadPanel}
          onPointerDown={preloadPanel}
          onFocus={preloadPanel}
        >
          <span className="tutor-launcher-seal" lang="zh-Hans" aria-hidden="true">
            问
          </span>
          <span className="tutor-launcher-label max-lg:sr-only">{t("Tutor")}</span>
        </Button>
      ) : null}
      {open && panel ? <panel.TutorPanel onClose={close} /> : null}
    </>
  );
}
