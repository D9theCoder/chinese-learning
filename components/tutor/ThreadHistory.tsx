"use client";
import { useState } from "react";
import { ReviewIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { useTutor } from "./TutorProvider";

/** Earlier chats on this device, newest first. */
export function ThreadHistory({ triggerClass }: { triggerClass: string }) {
  const { t, language } = useLanguage();
  const { threads, thread, openThread, deleteThread } = useTutor();
  const [open, setOpen] = useState(false);
  const format = new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-US", { month: "short", day: "numeric" });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className={triggerClass} aria-label={t("Chat history")}>
          <ReviewIcon aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="tutor-history z-[61] w-[min(320px,calc(100vw-24px))] p-1.5">
        <p className="m-0 px-2.5 pt-1.5 pb-1 text-(length:--type-label) font-semibold text-muted-foreground">{t("Recent chats")}</p>
        {threads?.length ? (
          <ul className="m-0 max-h-[min(360px,60dvh)] list-none overflow-y-auto p-0">
            {threads.map((item) => (
              <li key={item.id} className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  className="tutor-history-item"
                  aria-current={item.id === thread?.id ? "true" : undefined}
                  onClick={() => {
                    openThread(item.id);
                    setOpen(false);
                  }}
                >
                  <span className="min-w-0 flex-1 truncate text-left">{item.title}</span>
                  <span className="flex-none text-(length:--type-micro) text-muted-foreground">{format.format(new Date(item.updatedAt))}</span>
                </Button>
                <Button variant="ghost" size="icon" className="tutor-tool text-muted-foreground!" aria-label={t("Delete chat “{title}”", { title: item.title })} onClick={() => void deleteThread(item.id)}>
                  <TrashIcon aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 px-2.5 py-3 text-(length:--type-label) text-muted-foreground">{t("No saved chats yet.")}</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
