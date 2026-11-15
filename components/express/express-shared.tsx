"use client";
import Link from "next/link";
import { ChevronRightIcon, SearchIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyAlert } from "@/components/ui/study-alert";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

export const expressControlsClass =
  "grid [grid-template-columns:minmax(0,_1fr)] gap-4 py-5 px-0 [border-block:1px_solid_var(--border)] lg:[grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] lg:gap-6";

export const expressEntryFooterClass = "flex justify-between items-center flex-wrap gap-y-2 gap-x-5 mt-2";

export const expressGrammarDetailClass =
  "data-[slot=card]:p-6 data-[slot=card]:gap-3 data-[slot=card]:[overflow-wrap:anywhere] data-[slot=card]:min-w-0 max-[420px]:data-[slot=card]:py-5 max-[420px]:data-[slot=card]:px-4.5";

const expressMenuIconClass = "shrink-0 text-primary w-11 h-11 grid place-items-center max-[420px]:w-7.5";

export const expressMenuCopyClass = "flex flex-1 min-w-0 flex-col items-start gap-[3px] [overflow-wrap:anywhere]";

export const expressMenuTitleClass = "text-(length:--type-section) font-[650] leading-[1.4] text-primary";

const expressWayfindingClass = "flex items-center justify-between flex-wrap gap-y-1 gap-x-3 m-0 max-md:gap-1";

export function ExpressMenu({ className, ...props }: ComponentProps<typeof Card>) {
  return <Card className={cn("data-[slot=card]:[--express-menu-inset:24px] data-[slot=card]:block data-[slot=card]:overflow-hidden data-[slot=card]:p-0 data-[slot=card]:gap-0 data-[slot=card]:mb-6.5 max-[420px]:data-[slot=card]:[--express-menu-inset:18px]", className)} {...props} />;
}

export function ExpressLoading() {
  const t = useT();
  return (
    <div className="grid gap-4 max-w-225 express-loading" role="status" aria-label={t("Loading Express Learn")}>
      <Skeleton className="express-title-skeleton" />
      <Skeleton />
      <Skeleton />
      <Skeleton />
    </div>
  );
}

export function Failure({ message, retry, children }: { message: string; retry?: () => void; children?: ReactNode }) {
  return (
    <StudyAlert variant="error">
      <p><T>{message}</T></p>
      {retry ? (
        <Button variant="secondary" onClick={retry}>
          <T>Retry</T>
        </Button>
      ) : null}
      {children}
    </StudyAlert>
  );
}

export function MenuRow({
  href,
  title,
  titleNode,
  description,
  detail,
  icon,
  featured = false,
}: {
  href: string;
  title: string;
  titleNode?: ReactNode;
  description?: ReactNode;
  detail?: string;
  icon?: ReactNode;
  featured?: boolean;
}) {
  return (
    <Link
      className={`flex min-h-22 items-center gap-5 py-5.5 px-(--express-menu-inset) no-underline border-b border-b-vocabulary-border [transition:background-color_var(--motion-feedback)_var(--motion-ease-out),_border-color_var(--motion-feedback)_var(--motion-ease-out),_color_var(--motion-feedback)_var(--motion-ease-out),_opacity_var(--motion-feedback)_var(--motion-ease-out)] last:border-b-0 [a&:hover]:bg-vocabulary-hover [a&:focus-visible]:[outline-offset:-5px] max-[420px]:py-5 max-[420px]:px-(--express-menu-inset) max-[420px]:gap-2.5 active:[transform:scale(0.98)] [transition-property:background-color,_border-color,_color,_opacity,_transform] [transition-duration:var(--motion-feedback)] [transition-timing-function:var(--motion-ease-out)] express-menu-row${featured ? " express-featured" : ""}`}
      href={href}
    >
      {icon && <span className={cn(expressMenuIconClass, "express-menu-icon")}>{icon}</span>}
      <span className={expressMenuCopyClass}>
        <span
          className={cn(expressMenuTitleClass, "express-menu-title")}
          lang={/\p{Script=Han}/u.test(title) ? "zh-Hans" : undefined}
        >
          {titleNode ?? title}
        </span>
        {description && <span className="block express-menu-description">{description}</span>}
        {detail && (
          <span className="text-muted-foreground text-(length:--type-label) mt-[5px]">{detail}</span>
        )}
      </span>
      <ChevronRightIcon size={20} aria-hidden="true" />
    </Link>
  );
}

export function PageHeading({
  title,
  description,
  back,
  compact = false,
}: {
  title: string;
  description?: ReactNode;
  back?: { href: string; label: string };
  compact?: boolean;
}) {
  return (
    <>
      {back && (
        <div className={expressWayfindingClass}>
          <Button asChild variant="link">
            <Link href={back.href}>
              <Icon name="back" />
              {back.label}
            </Link>
          </Button>
          <Button asChild variant="link">
            <Link href="/vocabulary">
              <SearchIcon size={17} aria-hidden="true" />
              <T>Search source</T>
            </Link>
          </Button>
        </div>
      )}
      <div className={cn(compact ? "mb-1.5" : "mb-7.5 max-md:mb-3.5", "page-intro express-intro")}>
        <h1 className={compact ? "mb-1" : undefined} lang={/\p{Script=Han}/u.test(title) ? "zh-Hans" : undefined}>{title}</h1>
        {description && <p className={compact ? "mb-0" : undefined}>{description}</p>}
      </div>
    </>
  );
}
