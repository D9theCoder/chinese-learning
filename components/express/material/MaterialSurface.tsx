"use client";
import dynamic from "next/dynamic";
import { StudyAlert } from "@/components/ui/study-alert";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import { T } from "@/components/ui/T";
import { PronunciationNotice } from "@/components/pronunciation/Pronunciation";
import { useT } from "@/lib/i18n/LanguageProvider";
import { text } from "@/lib/corpus/content";
import { categoryLabels, type ExpressOverview } from "@/lib/express/types";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";
import { ExpressLoading, Failure, PageHeading } from "./material-shared";
import { GrammarDetail } from "./GrammarDetail";
import { isPrintedPinyin } from "./material-helpers";
import { MaterialResults } from "./MaterialResults";
import { MaterialToolbar } from "./MaterialToolbar";
import { useExpressMaterial } from "./use-express-material";

const CollectionPractice = dynamic(() => import("./CollectionPractice"));

/** One words or grammar material route: heading, tools, alerts and results. */
export function MaterialSurface({ path, overview }: { path: string[]; overview: ExpressOverview }) {
  const t = useT();
  const material = useExpressMaterial({ path, overview });
  const {
    branch,
    category,
    chapter,
    search,
    detail,
    grammarDetail,
    practiceActive,
    router,
    currentRoute,
    current,
    resource,
    study,
    restoringPages,
    displayed,
    setCursor,
    setPages,
  } = material;
  const title =
    branch === "words"
      ? t("Chapter {number}", { number: path[2] })
      : grammarDetail
        ? (text(detail?.record.topic_zh) ?? t("Grammar"))
        : (categoryLabels[category] ?? t("Grammar"));
  const back =
    branch === "words"
      ? { href: "/express/words", label: t("All chapters") }
      : grammarDetail
        ? { href: `/express/grammar/${category}?${search}`, label: categoryLabels[category] ?? t("Grammar") }
        : { href: "/express/grammar", label: t("All grammar") };
  const destinationError = useStudyDestination(
    (current || detail) && !practiceActive && !restoringPages
      ? { id: "express", href: currentRoute, label: title, itemId: detail?.locator.itemId }
      : null,
  );
  const practice = current ? (
    <CollectionPractice
      entries={current.entries}
      selection={displayed}
      revision={current.revision}
      expressRevision={current.expressRevision}
      route={currentRoute}
      title={title}
      active={practiceActive}
      onActiveChange={(active) =>
        router.replace(
          `${currentRoute}${active ? `${currentRoute.includes("?") ? "&" : "?"}practice=1` : ""}`,
          { scroll: false },
        )
      }
    />
  ) : null;
  return (
    <>
      <PageHeading
        title={title}
        description={
          branch === "words" && chapter ? (
            <>
              <span lang="zh-Hans">{text(chapter.title.zh)}</span>
              <span className="pinyin">
                <PinyinText>{text(chapter.title.pinyin)}</PinyinText>
              </span>
              <span className="meaning">{text(chapter.title.en)}</span>
            </>
          ) : detail ? (
            <span className={isPrintedPinyin(text(detail.record.topic_en)) ? "pinyin" : "meaning"}>
              <PinyinText>{text(detail.record.topic_en)}</PinyinText>
            </span>
          ) : undefined
        }
        back={back}
      />
      {!grammarDetail && !practiceActive && (
        <MaterialToolbar material={material} overview={overview}>
          {practice}
        </MaterialToolbar>
      )}
      {!grammarDetail && !practiceActive && branch !== "grammar" && <PronunciationNotice />}
      {study.error && <Failure message={study.error} retry={study.retry} />}
      {destinationError ? <StudyAlert variant="error">{t(destinationError)}</StudyAlert> : null}
      {restoringPages ? (
        <p role="status" className="small muted">
          <T>Loading entries up to your saved place…</T>
        </p>
      ) : null}
      {resource.error && (
        <Failure message={resource.error} retry={resource.retry}>
          {resource.status === 409 && (
            <Button
              variant="link"
              onClick={() => {
                setCursor(null);
                setPages(null);
                resource.retry();
              }}
            >
              <T>Refresh collection</T>
            </Button>
          )}
        </Failure>
      )}
      {grammarDetail ? (
        detail ? (
          <GrammarDetail entry={detail} />
        ) : (
          !resource.error && <ExpressLoading />
        )
      ) : current ? (
        <MaterialResults material={material} practice={practice} />
      ) : (
        !resource.error && <ExpressLoading />
      )}
    </>
  );
}
