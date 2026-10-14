import type { LearningTranslations } from "./translations";

// Separate imports let offline study load only the selected lesson's aids.
// Serwist precaches these local chunks so a cold offline open also works.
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

export async function loadLessonTranslations(lessonId: string): Promise<LearningTranslations> {
  const load = Object.hasOwn(loaders, lessonId) ? loaders[lessonId] : undefined;
  return load ? (await load()).default : {};
}
