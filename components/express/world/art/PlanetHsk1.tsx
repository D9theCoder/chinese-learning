import { useId, type ComponentProps, type CSSProperties } from "react";
import { cn } from "cn";

/* One 120-unit-wide tile of surface (x 34 to 154). Each tile is drawn twice,
 * 120 apart, so the drift loops without a seam. */
const land = (
  <>
    <path d="M44 62C44 52 54 47 64 49C72 44 84 50 84 60C90 66 86 78 76 78C72 86 58 86 54 78C46 78 42 70 44 62Z" />
    <path d="M80 104C80 96 90 92 98 95C106 90 118 96 116 104C120 110 112 117 104 114C98 119 84 116 80 104Z" />
    <path d="M114 68C114 60 122 55 130 58C138 54 148 60 146 68C150 76 140 83 132 80C126 85 114 78 114 68Z" />
    <ellipse cx="100" cy="44" rx="8" ry="3.5" />
    <ellipse cx="58" cy="100" rx="7" ry="4" />
    <ellipse cx="136" cy="104" rx="6" ry="3.5" />
    <g fill="var(--world-hsk1-land-lit)">
      <ellipse cx="62" cy="62" rx="9" ry="5" />
      <ellipse cx="99" cy="104" rx="7" ry="4" />
      <ellipse cx="131" cy="68" rx="7" ry="4" />
    </g>
  </>
);

const clouds = (
  <>
    <rect x="46" y="54" width="30" height="5" rx="2.5" />
    <rect x="58" y="61" width="20" height="4" rx="2" />
    <rect x="96" y="84" width="34" height="5" rx="2.5" />
    <rect x="108" y="91" width="20" height="4" rx="2" />
    <rect x="62" y="110" width="26" height="5" rx="2.5" />
    <rect x="120" y="42" width="24" height="4" rx="2" />
  </>
);

const glint = (i: number) => ({ "--i": i }) as CSSProperties;

/** HSK 1 planet: a tidal garden world. Decorative; needs an `.express-world` ancestor. */
export function PlanetHsk1({
  state = "published",
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { state?: "published" | "locked" }) {
  const id = useId();
  const sea = `${id}-sea`;
  const shade = `${id}-shade`;
  const halo = `${id}-halo`;
  const clip = `${id}-clip`;
  return (
    <svg
      viewBox="0 0 160 160"
      aria-hidden="true"
      focusable="false"
      data-planet="hsk-1"
      data-state={state}
      className={cn("world-art planet-art planet-hsk1", className)}
      {...props}
    >
      <defs>
        <radialGradient id={sea} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="var(--world-hsk1-sea-lit)" />
          <stop offset="0.5" stopColor="var(--world-hsk1-sea)" />
          <stop offset="1" stopColor="var(--world-hsk1-sea-deep)" />
        </radialGradient>
        <radialGradient id={shade} cx="0.32" cy="0.28" r="0.9">
          <stop offset="0.55" stopColor="var(--world-art-ink)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--world-art-ink)" stopOpacity="0.6" />
        </radialGradient>
        <radialGradient id={halo}>
          <stop offset="0.7" stopColor="var(--world-hsk1-halo)" stopOpacity="0.6" />
          <stop offset="1" stopColor="var(--world-hsk1-halo)" stopOpacity="0" />
        </radialGradient>
        <clipPath id={clip}>
          <circle cx="80" cy="80" r="46" />
        </clipPath>
      </defs>
      <g className="planet-react">
        <circle className="planet-halo" cx="80" cy="80" r="60" fill={`url(#${halo})`} />
        {/* Ring, far half: behind the globe. */}
        <g className="planet-ring">
          <g transform="rotate(-18 80 80)" fill="none" opacity="0.55">
            <path d="M10 80A70 16 0 0 1 150 80" stroke="var(--world-hsk1-ring)" strokeWidth="5" />
            <path d="M24 80A56 12.8 0 0 1 136 80" stroke="var(--world-hsk1-ring-lit)" strokeWidth="1.5" />
          </g>
        </g>
        <circle cx="80" cy="80" r="46" fill={`url(#${sea})`} />
        <g clipPath={`url(#${clip})`}>
          <g className="planet-land" fill="var(--world-hsk1-land)">
            {land}
            <g transform="translate(120 0)">{land}</g>
          </g>
          <g className="planet-clouds" fill="var(--world-hsk1-cloud)" opacity="0.85">
            {clouds}
            <g transform="translate(120 0)">{clouds}</g>
          </g>
        </g>
        <circle cx="80" cy="80" r="46" fill={`url(#${shade})`} />
        <path d="M48 62A37 37 0 0 1 82 43" fill="none" stroke="var(--world-hsk1-cloud)" strokeWidth="3" strokeLinecap="round" opacity="0.4" />
        <circle cx="80" cy="80" r="46" fill="none" stroke="var(--world-art-ink)" strokeWidth="2.5" />
        {/* Ring, near half: in front of the globe. */}
        <g className="planet-ring">
          <g transform="rotate(-18 80 80)" fill="none">
            <path d="M10 80A70 16 0 0 0 150 80" stroke="var(--world-hsk1-ring)" strokeWidth="5" />
            <path d="M24 80A56 12.8 0 0 0 136 80" stroke="var(--world-hsk1-ring-lit)" strokeWidth="1.5" />
          </g>
        </g>
        <g className="planet-moon-hop">
          <g className="planet-moon">
            <circle cx="30" cy="34" r="6.5" fill="var(--world-hsk1-moon)" stroke="var(--world-art-ink)" strokeWidth="2" />
            <circle cx="28" cy="32.5" r="1.6" fill="var(--world-hsk1-moon-shade)" />
            <circle cx="32.4" cy="36.2" r="1.1" fill="var(--world-hsk1-moon-shade)" />
          </g>
        </g>
      </g>
      {/* Reaction only: hidden at rest. */}
      <g className="planet-glints" fill="var(--world-hsk1-glint)">
        <path className="planet-glint" style={glint(0)} d="M128 24Q128 30 134 30Q128 30 128 36Q128 30 122 30Q128 30 128 24Z" />
        <path className="planet-glint" style={glint(1)} d="M140 91.5Q140 96 144.5 96Q140 96 140 100.5Q140 96 135.5 96Q140 96 140 91.5Z" />
        <path className="planet-glint" style={glint(2)} d="M26 113Q26 118 31 118Q26 118 26 123Q26 118 21 118Q26 118 26 113Z" />
      </g>
    </svg>
  );
}
