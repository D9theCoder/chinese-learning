import { lessonBookIds } from "@/lib/corpus/ids";

/** Top-level app routes. Navigation, resume and return-link rules build on these. */
export const routes = {
  home: "/",
  learn: "/learn",
  practice: "/practice",
  lessons: "/lessons",
  appendices: "/appendices",
  express: "/express",
  writing: "/writing",
  quiz: "/quiz",
  review: "/review",
  vocabulary: "/vocabulary",
  settings: "/settings",
} as const;

/** Study screens a learner can resume, as one path-matching pattern. */
export const resumablePathPattern = new RegExp(
  `^(?:${routes.lessons}/(?:[1-9]|1[0-5]|(?:${lessonBookIds.slice(1).join("|")})-l\\d{2})|${routes.express}(?:/[a-zA-Z0-9_-]+)*|${routes.writing}|${routes.review})$`,
  "u",
);

/** Routes (and their sub-paths) a character-practice Back link may return to. */
export const returnRoutes = [routes.vocabulary, routes.review, routes.express, routes.lessons] as const;
export const returnPrefixes = [`${routes.lessons}/`, `${routes.express}/`] as const;
