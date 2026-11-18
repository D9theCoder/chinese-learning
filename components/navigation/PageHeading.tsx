import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/layout/Icon";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

const wayfindingClass = "flex items-center justify-between flex-wrap gap-y-1 gap-x-3 m-0 max-md:gap-1";

/** Shared page title, optional description, and consistent back affordance. */
export function PageHeading({
  title,
  description,
  back,
  compact = false,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  back?: { href: string; label: string };
  compact?: boolean;
  className?: string;
}) {
  const titleLang = typeof title === "string" && /\p{Script=Han}/u.test(title) ? "zh-Hans" : undefined;
  return (
    <>
      {back && (
        <div className={wayfindingClass}>
          <Button asChild variant="link">
            <Link href={back.href}>
              <Icon name="back" />
              {back.label}
            </Link>
          </Button>
        </div>
      )}
      <div className={cn(compact ? "mb-1.5" : "mb-7.5 max-md:mb-3.5", "page-intro express-intro", className)}>
        <h1 className={compact ? "mb-1" : undefined} lang={titleLang}>
          {title}
        </h1>
        {description && <p className={compact ? "mb-0" : undefined}>{description}</p>}
      </div>
    </>
  );
}
