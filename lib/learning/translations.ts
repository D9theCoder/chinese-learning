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
import id01 from "./translations/id/l01";
import id02 from "./translations/id/l02";
import id03 from "./translations/id/l03";
import id04 from "./translations/id/l04";
import id05 from "./translations/id/l05";
import id06 from "./translations/id/l06";
import id07 from "./translations/id/l07";
import id08 from "./translations/id/l08";
import id09 from "./translations/id/l09";
import id10 from "./translations/id/l10";
import id11 from "./translations/id/l11";
import id12 from "./translations/id/l12";
import id13 from "./translations/id/l13";
import id14 from "./translations/id/l14";
import id15 from "./translations/id/l15";
import type { Language } from "@/lib/i18n";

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
const indonesian: Readonly<Record<string, LearningTranslations>> = {
  "dc2-ec1-l01": id01,
  "dc2-ec1-l02": id02,
  "dc2-ec1-l03": id03,
  "dc2-ec1-l04": id04,
  "dc2-ec1-l05": id05,
  "dc2-ec1-l06": id06,
  "dc2-ec1-l07": id07,
  "dc2-ec1-l08": id08,
  "dc2-ec1-l09": id09,
  "dc2-ec1-l10": id10,
  "dc2-ec1-l11": id11,
  "dc2-ec1-l12": id12,
  "dc2-ec1-l13": id13,
  "dc2-ec1-l14": id14,
  "dc2-ec1-l15": id15,
};
const empty: LearningTranslations = {};

export function getLessonTranslations(
  lessonId: string,
  language: Language = "en",
): LearningTranslations {
  const table = language === "id" ? indonesian : lessons;
  return Object.hasOwn(table, lessonId) ? table[lessonId] : empty;
}
