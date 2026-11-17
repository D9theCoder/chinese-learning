import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "cn";

type DormantKind = "craters" | "bands" | "ice" | "rifts";
const kinds: DormantKind[] = ["craters", "bands", "ice", "rifts"];

/* HSK 3 draws craters, HSK 4 bands, HSK 5 ice, HSK 6 rifts; later ids cycle. */
function kindFor(planetId: string): DormantKind {
  const n = Number(/(\d+)$/u.exec(planetId)?.[1] ?? 3);
  return kinds[(((n - 3) % 4) + 4) % 4] ?? "craters";
}

const line = "var(--world-art-ink)";

/* Drawn behind the globe, so only what clears the limb shows. */
const behind: Record<DormantKind, ReactNode> = {
  craters: null,
  bands: (
    <g transform="rotate(32 80 80)" fill="none" opacity="0.55">
      <path d="M16 80A64 9 0 0 1 144 80" stroke="var(--p-lit)" strokeWidth="3" />
    </g>
  ),
  ice: null,
  rifts: null,
};

/* Clipped to the globe. */
const surface: Record<DormantKind, ReactNode> = {
  craters: (
    <>
      <g fill="var(--p-lit)" opacity="0.7">
        <ellipse cx="52" cy="65.4" rx="8" ry="6" />
        <ellipse cx="106" cy="67.2" rx="6" ry="4.5" />
        <ellipse cx="50" cy="97.1" rx="5" ry="3.8" />
        <ellipse cx="108" cy="99.4" rx="7" ry="5" />
        <ellipse cx="80" cy="45" rx="6" ry="3.5" />
        <ellipse cx="84" cy="117" rx="6" ry="3.2" />
      </g>
      <g fill="var(--p-mark)">
        <ellipse cx="52" cy="64" rx="8" ry="6" />
        <ellipse cx="106" cy="66" rx="6" ry="4.5" />
        <ellipse cx="50" cy="96" rx="5" ry="3.8" />
        <ellipse cx="108" cy="98" rx="7" ry="5" />
        <ellipse cx="80" cy="44" rx="6" ry="3.5" />
        <ellipse cx="84" cy="116" rx="6" ry="3.2" />
      </g>
    </>
  ),
  bands: (
    <>
      <path fill="var(--p-mark)" d="M30 54Q80 60 130 54V61Q80 67 30 61Z" />
      <path fill="var(--p-lit)" opacity="0.35" d="M30 72Q80 79 130 72V82Q80 89 30 82Z" />
      <path fill="var(--p-mark)" d="M30 96Q80 103 130 96V101Q80 108 30 101Z" />
      <path fill="var(--p-mark)" d="M30 110Q80 116 130 110V114Q80 120 30 114Z" />
      <ellipse cx="107" cy="89" rx="7" ry="4" fill="var(--p-deep)" />
      <ellipse cx="107" cy="89" rx="3.5" ry="1.8" fill="var(--p-mark)" />
    </>
  ),
  ice: (
    <>
      <g fill="var(--p-lit)">
        <ellipse cx="80" cy="38" rx="34" ry="11" />
        <ellipse cx="80" cy="124" rx="28" ry="8" />
      </g>
      <path d="M44 70h14M100 64h14M46 98h12M102 102h12" fill="none" stroke="var(--p-lit)" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
    </>
  ),
  rifts: (
    <>
      <g fill="var(--p-mark)">
        <ellipse cx="84" cy="50" rx="8" ry="4" />
        <ellipse cx="50" cy="100" rx="6" ry="3.5" />
        <ellipse cx="104" cy="112" rx="7" ry="3" />
      </g>
      <path
        d="M54 52L66 66L59 80L73 93L68 110M66 66L80 70M100 48L92 62L104 75L97 90L106 104"
        fill="none"
        stroke="var(--p-deep)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
};

/* Drawn in front of the globe, clear of the limb and inside the ward circle. */
const front: Record<DormantKind, ReactNode> = {
  craters: (
    <>
      <circle cx="124" cy="44" r="5" fill="var(--p-lit)" stroke={line} strokeWidth="2" />
      <circle cx="135" cy="58" r="3" fill="var(--p-mark)" stroke={line} strokeWidth="1.8" />
    </>
  ),
  bands: (
    <g transform="rotate(32 80 80)" fill="none">
      <path d="M16 80A64 9 0 0 0 144 80" stroke="var(--p-lit)" strokeWidth="3" />
    </g>
  ),
  ice: (
    <g fill="none" stroke="var(--p-lit)" strokeLinecap="round">
      <path d="M58 31Q80 17 102 31" strokeWidth="2.5" opacity="0.8" />
      <path d="M66 24Q80 15 94 24" strokeWidth="2" opacity="0.5" />
    </g>
  ),
  rifts: (
    <g stroke={line} strokeWidth="1.8" strokeLinejoin="round">
      <path fill="var(--p-mark)" d="M22 84L28 80L31 86L25 89Z" />
      <path fill="var(--p-lit)" d="M30 100L35 98L36 104L31 105Z" />
      <path fill="var(--p-mark)" d="M128 108L134 106L135 112L129 113Z" />
      <path fill="var(--p-lit)" d="M136 92L140 90L142 95L137 96Z" />
      <path fill="var(--p-mark)" d="M118 120L122 118L124 123L119 124Z" />
    </g>
  ),
};

/* The same lock layer as PlanetHsk2: veil, ward circle and padlock. */
const lock = (
  <g className="planet-lock">
    <circle cx="80" cy="80" r="46" fill={line} opacity="0.3" />
    <circle className="planet-ward" cx="80" cy="80" r="68" fill="none" stroke="var(--world-lock)" strokeWidth="2" strokeLinecap="round" pathLength={120} strokeDasharray="2 3" />
    <g className="planet-lock-body">
      <path d="M70 78V69a10 10 0 0 1 20 0v9" fill="none" stroke={line} strokeWidth="8" />
      <path d="M70 78V69a10 10 0 0 1 20 0v9" fill="none" stroke="var(--world-lock)" strokeWidth="3.5" />
      <rect x="63" y="78" width="34" height="26" rx="6" fill="var(--world-lock)" stroke={line} strokeWidth="2.5" />
      <path d="M69 84h9" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <circle cx="80" cy="88.5" r="3.2" fill={line} />
      <path d="M80 89v7" fill="none" stroke={line} strokeWidth="3" strokeLinecap="round" />
    </g>
  </g>
);

/** A dormant stand-in for planets that have no design of their own yet (HSK 3 and
 * later). The silhouette varies with the planet id. Decorative; needs the world palette. */
export function PlanetDormant({
  planetId,
  state = "locked",
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { planetId: string; state?: "published" | "locked" }) {
  const id = useId();
  const skin = `${id}-skin`;
  const shade = `${id}-shade`;
  const halo = `${id}-halo`;
  const clip = `${id}-clip`;
  const kind = kindFor(planetId);
  return (
    <svg
      viewBox="0 0 160 160"
      aria-hidden="true"
      focusable="false"
      data-planet={planetId}
      data-kind={kind}
      data-state={state}
      className={cn("world-art planet-art planet-dormant", className)}
      {...props}
    >
      <defs>
        <radialGradient id={skin} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="var(--p-lit)" />
          <stop offset="0.5" stopColor="var(--p-base)" />
          <stop offset="1" stopColor="var(--p-deep)" />
        </radialGradient>
        <radialGradient id={shade} cx="0.32" cy="0.28" r="0.9">
          <stop offset="0.55" stopColor={line} stopOpacity="0" />
          <stop offset="1" stopColor={line} stopOpacity="0.6" />
        </radialGradient>
        <radialGradient id={halo}>
          <stop offset="0.72" stopColor="var(--p-halo)" stopOpacity="0.6" />
          <stop offset="1" stopColor="var(--p-halo)" stopOpacity="0" />
        </radialGradient>
        <clipPath id={clip}>
          <circle cx="80" cy="80" r="46" />
        </clipPath>
      </defs>
      <g className="planet-react">
        <circle className="planet-halo" cx="80" cy="80" r="62" fill={`url(#${halo})`} />
        {behind[kind]}
        <circle cx="80" cy="80" r="46" fill={`url(#${skin})`} />
        <g clipPath={`url(#${clip})`}>{surface[kind]}</g>
        <circle cx="80" cy="80" r="46" fill={`url(#${shade})`} />
        <path d="M48 62A37 37 0 0 1 82 43" fill="none" stroke="var(--p-lit)" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
        <circle cx="80" cy="80" r="46" fill="none" stroke={line} strokeWidth="2.5" />
        {front[kind]}
        {state === "locked" ? lock : null}
      </g>
    </svg>
  );
}
