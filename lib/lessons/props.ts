/** The object each lesson is pictured as, and the paper its texts are printed on. */
export type PropKind =
  | "doors" | "ticket" | "badge" | "book" | "frame" | "price" | "signpost" | "calendar" | "clock"
  | "pass" | "tray" | "menu" | "box" | "shirt" | "notice" | "envelope";
export type Paper = "receipt" | "ticket" | "menu" | "calendar" | "letter" | "sign";

export type LessonProp = {
  kind: PropKind;
  paper: Paper;
  /** Hanzi on the object, always from the lesson's own title or text. */
  hanzi: readonly string[];
  /** A price, date or seat printed in that lesson's text. */
  figure?: string;
};

const prop = (kind: PropKind, paper: Paper, hanzi: string, figure?: string): LessonProp => ({
  kind,
  paper,
  hanzi: hanzi.split(" ").filter(Boolean),
  ...(figure ? { figure } : {}),
});

export const lessonProps: Readonly<Record<string, LessonProp>> = {
  "dc2-ec1-l01": prop("doors", "letter", "你 好"),
  "dc2-ec1-l02": prop("ticket", "ticket", "国"),
  "dc2-ec1-l03": prop("badge", "sign", "名字"),
  "dc2-ec1-l04": prop("book", "letter", "法语"),
  "dc2-ec1-l05": prop("frame", "letter", "家"),
  "dc2-ec1-l06": prop("price", "receipt", "香蕉", "1.80"),
  "dc2-ec1-l07": prop("signpost", "sign", "银行"),
  "dc2-ec1-l08": prop("calendar", "calendar", "今天", "28"),
  "dc2-ec1-l09": prop("clock", "calendar", "今天"),
  "dc2-ec1-l10": prop("pass", "ticket", "公园"),
  "dc2-ec1-l11": prop("tray", "menu", "食堂"),
  "dc2-ec1-l12": prop("menu", "menu", "红茶 绿茶 咖啡"),
  "dc2-ec1-l13": prop("box", "letter", "家"),
  "dc2-ec1-l14": prop("shirt", "receipt", "毛衣"),
  "dc2-ec1-l15": prop("notice", "sign", "打工"),
  "hsk2-course-l01": prop("menu", "menu", "北京 烤鸭"),
  "hsk2-course-l02": prop("ticket", "ticket", "北"),
  "hsk2-course-l03": prop("pass", "ticket", "西安"),
  "hsk2-course-l04": prop("shirt", "receipt", "红色"),
  "hsk2-course-l05": prop("doors", "letter", "朋 友"),
  "hsk2-course-l06": prop("calendar", "calendar", "生日"),
  "hsk2-course-l07": prop("notice", "sign", "篮球"),
  "hsk2-course-l08": prop("envelope", "letter", "记得"),
  "hsk2-course-l09": prop("price", "receipt", "奶茶"),
  "hsk2-course-l10": prop("clock", "calendar", "考试"),
  "hsk2-course-l11": prop("tray", "menu", "菜"),
  "hsk2-course-l12": prop("signpost", "sign", "北京"),
  "hsk2-course-l13": prop("book", "letter", "中文"),
  "hsk2-course-l14": prop("doors", "calendar", "过 年"),
  "hsk2-course-l15": prop("ticket", "ticket", "中"),
  "hsk3-course-l01": prop("signpost", "sign", "机场"),
  "hsk3-course-l02": prop("tray", "menu", "点"),
  "hsk3-course-l03": prop("signpost", "sign", "小区"),
  "hsk3-course-l04": prop("badge", "ticket", "宾馆"),
  "hsk3-course-l05": prop("frame", "letter", "照片"),
  "hsk3-course-l06": prop("pass", "ticket", "高铁"),
  "hsk3-course-l07": prop("shirt", "receipt", "短裤"),
  "hsk3-course-l08": prop("calendar", "calendar", "出院"),
  "hsk3-course-l09": prop("envelope", "letter", "打不好"),
  "hsk3-course-l10": prop("book", "letter", "书"),
  "hsk3-course-l11": prop("notice", "sign", "问题"),
  "hsk3-course-l12": prop("calendar", "calendar", "天气"),
  "hsk3-course-l13": prop("doors", "letter", "邻 居"),
  "hsk3-course-l14": prop("book", "receipt", "借"),
  "hsk3-course-l15": prop("signpost", "sign", "南京"),
  "hsk3-course-l16": prop("pass", "ticket", "熊猫"),
  "hsk3-course-l17": prop("notice", "sign", "认真"),
  "hsk3-course-l18": prop("menu", "menu", "饺子"),
};

/** A lesson with no authored prop still gets an object: a plain book. */
export const lessonPropOf = (lessonId: string): LessonProp => lessonProps[lessonId] ?? prop("book", "letter", "书");

export type Receipt = {
  /** The line that states the total; the sum is printed under it, also when the text spans several slides. */
  after: string;
  items: readonly { hanzi: string; price: number; count: number }[];
  total: number;
};

/** Sums spoken in a text and added up under it. Every figure comes from that text's lines. */
export const textReceipts: Readonly<Record<string, Receipt>> = {
  "dc2-ec1-l06-s06": { after: "dc2-ec1-l06-t011", items: [{ hanzi: "面包", price: 4.5, count: 2 }], total: 9 },
  "dc2-ec1-l06-s08": {
    after: "dc2-ec1-l06-t017",
    items: [
      { hanzi: "香蕉", price: 1.8, count: 4 },
      { hanzi: "苹果", price: 3.5, count: 3 },
    ],
    total: 17.7,
  },
};
