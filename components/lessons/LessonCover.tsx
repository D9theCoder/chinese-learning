import type { ReactNode } from "react";
import { cn } from "cn";
import { lessonPropOf, type LessonProp, type PropKind } from "@/lib/lessons/props";

const ink = "var(--prop-ink)";
const edge = "var(--prop-edge)";
const red = "var(--prop-red)";
const yellow = "var(--prop-yellow)";
const paper = "var(--prop-paper)";
const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Hanzi on a prop, sized down so two or three characters keep to its width. */
function Zh({ x, y, size, width, fill = ink, children }: { x: number; y: number; size: number; width?: number; fill?: string; children: string }) {
  const fitted = width ? Math.min(size, width / Array.from(children).length) : size;
  return (
    <text x={x} y={y} fontSize={fitted} fill={fill} textAnchor="middle" dominantBaseline="central" className="font-hanzi">
      {children}
    </text>
  );
}

function Figure({ x, y, size, fill = ink, children }: { x: number; y: number; size: number; fill?: string; children: string }) {
  return (
    <text x={x} y={y} fontSize={size} fill={fill} textAnchor="middle" dominantBaseline="central" fontWeight={900} className="lesson-cover-figure">
      {children}
    </text>
  );
}

const person = (cx: number, cy: number, r: number, w: number, h: number) => (
  <>
    <circle cx={cx} cy={cy} r={r} fill={ink} />
    <path d={`M${cx - w} 73a${w} ${h} 0 0 1 ${w * 2} 0Z`} fill={ink} />
  </>
);

const drawings: Record<PropKind, (prop: LessonProp) => ReactNode> = {
  doors: ({ hanzi }) => (
    <>
      <rect x="28" y="6" width="64" height="78" fill={ink} data-solid="" />
      <rect x="33" y="11" width="26" height="73" fill={red} />
      <rect x="61" y="11" width="26" height="73" fill={red} />
      <path d="M46 26 60 40 46 54 32 40ZM74 26 88 40 74 54 60 40Z" transform="translate(6.9 6) scale(.85)" fill={yellow} />
      <Zh x={46} y={40} size={15}>{hanzi[0]}</Zh>
      <Zh x={74} y={40} size={15}>{hanzi[1] ?? hanzi[0]}</Zh>
      <circle cx="55" cy="64" r="2.4" fill={yellow} />
      <circle cx="65" cy="64" r="2.4" fill={yellow} />
    </>
  ),
  ticket: ({ hanzi }) => (
    <>
      <rect x="8" y="20" width="104" height="50" fill={paper} stroke={edge} strokeWidth="1.5" />
      <rect x="8" y="20" width="32" height="50" fill={red} />
      <Zh x={24} y={45} size={28} fill={paper}>{hanzi[0]}</Zh>
      <path d="M84 22V68" {...line} stroke={ink} strokeWidth="2" strokeDasharray="3 5" />
      <path d="M48 34H76M48 45H70M48 56H76" {...line} stroke={ink} strokeWidth="3" />
      <path d="M93 30V60M98 30V60M103 30V60" {...line} stroke={edge} strokeWidth="1.5" />
    </>
  ),
  badge: ({ hanzi }) => (
    <>
      <rect x="18" y="14" width="84" height="64" fill={paper} stroke={edge} strokeWidth="1.5" />
      <rect x="18" y="14" width="84" height="20" fill={red} />
      <rect x="50" y="20" width="20" height="7" rx="3.5" fill={paper} />
      <Zh x={60} y={56} size={28} width={70}>{hanzi[0]}</Zh>
    </>
  ),
  book: ({ hanzi }) => (
    <>
      <rect x="28" y="6" width="64" height="78" fill={ink} data-solid="" />
      <rect x="28" y="6" width="10" height="78" fill={red} />
      <rect x="45" y="20" width="40" height="30" fill={paper} />
      <Zh x={65} y={35} size={20} width={36}>{hanzi[0]}</Zh>
      <path d="M47 63H83M47 70H70" {...line} stroke={paper} strokeWidth="2" />
    </>
  ),
  frame: () => (
    <>
      <rect x="14" y="8" width="92" height="74" fill={red} />
      <rect x="21" y="15" width="78" height="58" fill={paper} />
      {person(40, 36, 8, 13.6, 16)}
      {person(78, 38, 8, 13.6, 16)}
      {person(60, 50, 5.5, 9.4, 11)}
    </>
  ),
  price: ({ hanzi, figure }) => (
    <>
      <rect x="14" y="8" width="92" height="74" fill={yellow} />
      <rect x="19" y="13" width="82" height="64" fill="none" stroke={red} strokeWidth="2.5" />
      <Zh x={60} y={figure ? 31 : 45} size={figure ? 26 : 34} width={74} fill={red}>{hanzi[0]}</Zh>
      {figure ? <Figure x={60} y={60} size={32}>{figure}</Figure> : null}
    </>
  ),
  signpost: ({ hanzi }) => (
    <>
      <rect x="55" y="46" width="7" height="40" fill={ink} data-solid="" />
      <path d="M10 12H92L110 31 92 50H10Z" fill={red} />
      <Zh x={51} y={31} size={27} width={76} fill={paper}>{hanzi[0]}</Zh>
    </>
  ),
  calendar: ({ hanzi, figure }) => (
    <>
      <rect x="25" y="10" width="70" height="74" fill={paper} stroke={edge} strokeWidth="1.5" />
      <rect x="25" y="10" width="70" height="20" fill={red} />
      <path d="M42 5V16M78 5V16" {...line} stroke={ink} strokeWidth="4" />
      {figure ? <Figure x={60} y={59} size={52}>{figure}</Figure> : <Zh x={60} y={57} size={29} width={60}>{hanzi[0]}</Zh>}
    </>
  ),
  clock: () => (
    <>
      <circle cx="60" cy="45" r="36" fill={paper} stroke={edge} strokeWidth="3" />
      <path d="M60 15V21M60 69V75M30 45H36M84 45H90" {...line} stroke={ink} strokeWidth="3" />
      <path d="M60 45V25M60 45 75 54" {...line} stroke={red} strokeWidth="5.5" />
    </>
  ),
  pass: ({ hanzi }) => (
    <>
      <path d="M8 20H112V37a8 8 0 0 0 0 16V70H8V53a8 8 0 0 0 0-16Z" fill={red} />
      <path d="M84 25V66" {...line} stroke={paper} strokeWidth="2.5" strokeDasharray="3 6" />
      <Zh x={49} y={45} size={27} width={58} fill={paper}>{hanzi[0]}</Zh>
      <path d="M97 35 99.4 41.6 106 42 100.8 46.2 102.6 52.8 97 49 91.4 52.8 93.2 46.2 88 42 94.6 41.6Z" fill={yellow} />
    </>
  ),
  tray: ({ hanzi }) => (
    <>
      <rect x="6" y="18" width="108" height="54" fill={ink} data-solid="" />
      <circle cx="37" cy="45" r="21" fill={paper} />
      <Zh x={37} y={45} size={24} width={34} fill={red}>{hanzi[0]}</Zh>
      <rect x="65" y="26" width="25" height="16" fill={paper} />
      <rect x="65" y="48" width="25" height="16" fill={red} />
      <path d="M99 26V64M105 26V64" {...line} stroke={yellow} strokeWidth="3" />
    </>
  ),
  menu: ({ hanzi }) => {
    const width = 28;
    const gap = 8;
    const left = 60 - (hanzi.length * width + (hanzi.length - 1) * gap) / 2;
    return (
      <>
        <rect x="8" y="6" width="104" height="7" fill={red} />
        {hanzi.map((name, index) => {
          const x = left + index * (width + gap);
          const lead = index === 0;
          return (
            <g key={name}>
              <path d={`M${x + width / 2} 13V22`} {...line} stroke={red} strokeWidth="2" />
              <rect x={x} y="22" width={width} height="62" fill={lead ? red : paper} stroke={red} strokeWidth="2" />
              {Array.from(name).map((character, row) => (
                <Zh key={row} x={x + width / 2} y={40 + row * 25} size={22} fill={lead ? paper : ink}>{character}</Zh>
              ))}
            </g>
          );
        })}
      </>
    );
  },
  box: ({ hanzi }) => (
    <>
      <path d="M18 32 60 20 102 32V74L60 86 18 74Z" fill={yellow} stroke={edge} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M18 32 60 44 102 32M60 44V86" {...line} stroke={edge} strokeWidth="1.5" />
      <path d="M38 26 80 38V52" {...line} stroke={red} strokeWidth="6" />
      <Zh x={39} y={60} size={23}>{hanzi[0]}</Zh>
    </>
  ),
  shirt: ({ hanzi }) => (
    <>
      <path d="M34 10H86L106 32 95 43 86 36V82H34V36L25 43 14 32Z" fill={red} />
      <path d="M47 10a13 10 0 0 0 26 0" fill={paper} />
      <path d="M34 71H86" {...line} stroke={paper} strokeWidth="3" />
      <path d="M74 46 88 58" {...line} stroke={ink} strokeWidth="1.5" />
      <rect x="77" y="56" width="38" height="20" fill={yellow} stroke={ink} strokeWidth="2" />
      <Zh x={96} y={66} size={15} width={33}>{hanzi[0]}</Zh>
    </>
  ),
  notice: ({ hanzi }) => (
    <>
      <rect x="22" y="6" width="76" height="50" fill={paper} stroke={edge} strokeWidth="1.5" />
      <Zh x={60} y={31} size={29} width={66} fill={red}>{hanzi[0]}</Zh>
      <path d="M22 56H41V86H22ZM41 56H60V78H41ZM60 56H79V86H60ZM79 56H98V80H79Z" fill={paper} stroke={ink} strokeWidth="2" />
    </>
  ),
  envelope: ({ hanzi }) => (
    <>
      <rect x="10" y="16" width="100" height="60" fill={paper} stroke={edge} strokeWidth="1.5" />
      <path d="M10 16 60 46 110 16" {...line} stroke={edge} strokeWidth="1.5" />
      <rect x="88" y="22" width="16" height="19" fill={red} />
      <Zh x={58} y={62} size={21} width={66}>{hanzi[0]}</Zh>
    </>
  ),
};

/** The lesson pictured as one object. Decorative: the title beside it says everything it says. */
export function LessonCover({ lessonId, className }: { lessonId: string; className?: string }) {
  const prop = lessonPropOf(lessonId);
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 120 90" data-prop={prop.kind} className={cn("lesson-cover block", className)}>
      {drawings[prop.kind](prop)}
    </svg>
  );
}

/** One cell per section, inked when it is studied. The count beside it says the same in words. */
export function LessonCells({ studied, total }: { studied: number; total: number }) {
  return (
    <span className="lesson-cells" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <span key={index} data-inked={index < studied ? "" : undefined} />
      ))}
    </span>
  );
}
