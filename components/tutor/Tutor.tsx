"use client";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import { TutorPanel } from "./TutorPanel";
import { useTutor } from "./TutorProvider";

/** The launcher seal and, when open, the tutor panel. Mounted once in the
 * app shell so a conversation survives navigation between pages. */
export function Tutor() {
  const t = useT();
  const { open, setOpen, toggle, prefs, status } = useTutor();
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
          className={cn("tutor-launcher", open && "max-md:hidden!")}
          aria-label={open ? t("Close the tutor") : t("Open the Chinese tutor")}
          aria-expanded={open}
          title={t("Chinese tutor (Ctrl+/)")}
          data-open={open || undefined}
          data-busy={status === "streaming" || undefined}
          onClick={toggle}
        >
          <span className="tutor-launcher-seal" lang="zh-Hans" aria-hidden="true">
            问
          </span>
          <span className="tutor-launcher-label max-lg:sr-only">{t("Tutor")}</span>
        </Button>
      ) : null}
      {open ? <TutorPanel onClose={close} /> : null}
    </>
  );
}
