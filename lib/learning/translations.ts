import l01 from "./translations/l01";
import l02 from "./translations/l02";
import l03 from "./translations/l03";
import l04 from "./translations/l04";
import l05 from "./translations/l05";
import l06 from "./translations/l06";
import l07 from "./translations/l07";
import l08 from "./translations/l08";
import l09 from "./translations/l09";
import l10 from "./translations/l10";
import l11 from "./translations/l11";
import l12 from "./translations/l12";
import l13 from "./translations/l13";
import l14 from "./translations/l14";
import l15 from "./translations/l15";

export type LearningTranslations = Readonly<Record<string, string>>;

const lessons: Readonly<Record<string, LearningTranslations>> = {
  "dc2-ec1-l01": l01,
  "dc2-ec1-l02": l02,
  "dc2-ec1-l03": l03,
  "dc2-ec1-l04": l04,
  "dc2-ec1-l05": l05,
  "dc2-ec1-l06": l06,
  "dc2-ec1-l07": l07,
  "dc2-ec1-l08": l08,
  "dc2-ec1-l09": l09,
  "dc2-ec1-l10": l10,
  "dc2-ec1-l11": l11,
  "dc2-ec1-l12": l12,
  "dc2-ec1-l13": l13,
  "dc2-ec1-l14": l14,
  "dc2-ec1-l15": l15,
};
const empty: LearningTranslations = {};

export function getLessonTranslations(lessonId: string): LearningTranslations {
  return lessons[lessonId] ?? empty;
}
