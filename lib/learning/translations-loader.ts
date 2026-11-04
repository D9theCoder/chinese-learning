import type { Language } from "@/lib/i18n";
import type { LearningTranslations } from "./translations";

// One chunk per lesson keeps a lesson page from loading every English aid.
// Serwist precaches these local chunks with the app shell.
const loaders: Record<string, () => Promise<{ default: LearningTranslations }>> = {
  "dc2-ec1-l01": () => import("./translations/l01"),
  "dc2-ec1-l02": () => import("./translations/l02"),
  "dc2-ec1-l03": () => import("./translations/l03"),
  "dc2-ec1-l04": () => import("./translations/l04"),
  "dc2-ec1-l05": () => import("./translations/l05"),
  "dc2-ec1-l06": () => import("./translations/l06"),
  "dc2-ec1-l07": () => import("./translations/l07"),
  "dc2-ec1-l08": () => import("./translations/l08"),
  "dc2-ec1-l09": () => import("./translations/l09"),
  "dc2-ec1-l10": () => import("./translations/l10"),
  "dc2-ec1-l11": () => import("./translations/l11"),
  "dc2-ec1-l12": () => import("./translations/l12"),
  "dc2-ec1-l13": () => import("./translations/l13"),
  "dc2-ec1-l14": () => import("./translations/l14"),
  "dc2-ec1-l15": () => import("./translations/l15"),
};

const indonesianLoaders: typeof loaders = {
  "dc2-ec1-l01": () => import("./translations/id/l01"),
  "dc2-ec1-l02": () => import("./translations/id/l02"),
  "dc2-ec1-l03": () => import("./translations/id/l03"),
  "dc2-ec1-l04": () => import("./translations/id/l04"),
  "dc2-ec1-l05": () => import("./translations/id/l05"),
  "dc2-ec1-l06": () => import("./translations/id/l06"),
  "dc2-ec1-l07": () => import("./translations/id/l07"),
  "dc2-ec1-l08": () => import("./translations/id/l08"),
  "dc2-ec1-l09": () => import("./translations/id/l09"),
  "dc2-ec1-l10": () => import("./translations/id/l10"),
  "dc2-ec1-l11": () => import("./translations/id/l11"),
  "dc2-ec1-l12": () => import("./translations/id/l12"),
  "dc2-ec1-l13": () => import("./translations/id/l13"),
  "dc2-ec1-l14": () => import("./translations/id/l14"),
  "dc2-ec1-l15": () => import("./translations/id/l15"),
};

export async function loadLessonTranslations(
  lessonId: string,
  language: Language = "en",
): Promise<LearningTranslations> {
  const table = language === "id" ? indonesianLoaders : loaders;
  const load = Object.hasOwn(table, lessonId) ? table[lessonId] : undefined;
  return load ? (await load()).default : {};
}
