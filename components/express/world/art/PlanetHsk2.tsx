import { useId, type ComponentProps } from "react";
import { cn } from "cn";

/* One 120-unit-wide tile of dunes (x 34 to 154), drawn twice, 120 apart, so the
 * published state can drift it without a seam. The locked planet does not turn. */
const dunes = (
  <>
    <path fill="var(--p-band)" d="M34 50q15-5 30 0t30 0t30 0t30 0v9q-15 5-30 0t-30 0t-30 0t-30 0z" />
    <path fill="var(--p-band-deep)" d="M34 68q15 6 30 0t30 0t30 0t30 0v12q-15-6-30 0t-30 0t-30 0t-30 0z" />
    <path fill="var(--p-band)" d="M34 92q15-4 30 0t30 0t30 0t30 0v9q-15 4-30 0t-30 0t-30 0t-30 0z" />
    <path fill="var(--p-band-deep)" d="M34 110q15 4 30 0t30 0t30 0t30 0v6q-15-4-30 0t-30 0t-30 0t-30 0z" />
    <g fill="var(--p-mesa)">
      <ellipse cx="88" cy="41" rx="6" ry="2.2" />
      <ellipse cx="62" cy="86.5" rx="6" ry="2.2" />
      <ellipse cx="112" cy="86.5" rx="5" ry="2" />
      <ellipse cx="84" cy="105.5" rx="5" ry="1.8" />
      <ellipse cx="146" cy="41" rx="5" ry="2" />
    </g>
  </>
);

/** HSK 2 planet: a crystal dune world. The drawing reads `--p-*` colours, which
 * `data-state` switches between the vivid and the dormant palette; the lock is
 * its own layer. Decorative; needs an `.express-world` ancestor. */
export function PlanetHsk2({
  state = "locked",
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { state?: "published" | "locked" }) {
  const id = useId();
  const sand = `${id}-sand`;
  const shade = `${id}-shade`;
  const halo = `${id}-halo`;
  const clip = `${id}-clip`;
  const locked = state === "locked";
  return (
    <svg
      viewBox="0 0 160 160"
      aria-hidden="true"
      focusable="false"
      data-planet="hsk-2"
      data-state={state}
      className={cn("world-art planet-art planet-hsk2", className)}
      {...props}
    >
      <defs>
        <radialGradient id={sand} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="var(--p-lit)" />
          <stop offset="0.5" stopColor="var(--p-base)" />
          <stop offset="1" stopColor="var(--p-deep)" />
        </radialGradient>
        <radialGradient id={shade} cx="0.32" cy="0.28" r="0.9">
          <stop offset="0.55" stopColor="var(--world-art-ink)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--world-art-ink)" stopOpacity="0.6" />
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
        {/* Crystal spires: drawn behind the globe, so only the part past the limb shows. */}
        <g className="planet-spires" strokeLinejoin="round">
          <path fill="var(--p-crystal-lit)" d="M86.7 40.1L97.6 25.8L92.4 42ZM99.1 44.2L118.2 31.1L104.6 48.5ZM110.3 53.2L127 49.5L113.6 58.2ZM42.9 95.7L32.4 107.5L45.4 100Z" />
          <path fill="var(--p-crystal)" d="M92.4 42L97.6 25.8L98.1 43.8ZM104.6 48.5L118.2 31.1L110.2 52.8ZM113.6 58.2L127 49.5L116.8 63.3ZM45.4 100L32.4 107.5L47.9 104.3Z" />
          <path fill="none" stroke="var(--world-art-ink)" strokeWidth="2" d="M86.7 40.1L97.6 25.8L98.1 43.8M99.1 44.2L118.2 31.1L110.2 52.8M110.3 53.2L127 49.5L116.8 63.3M42.9 95.7L32.4 107.5L47.9 104.3" />
        </g>
        <circle cx="80" cy="80" r="46" fill={`url(#${sand})`} />
        <g clipPath={`url(#${clip})`}>
          <g className="planet-dunes">
            {dunes}
            <g transform="translate(120 0)">{dunes}</g>
          </g>
        </g>
        <circle cx="80" cy="80" r="46" fill={`url(#${shade})`} />
        <path d="M48 62A37 37 0 0 1 82 43" fill="none" stroke="var(--p-band)" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
        <circle cx="80" cy="80" r="46" fill="none" stroke="var(--world-art-ink)" strokeWidth="2.5" />
        {/* Locked layer: veil, ward circle and padlock. Unlocking removes this layer only. */}
        {locked ? (
          <g className="planet-lock">
            <circle cx="80" cy="80" r="46" fill="var(--world-art-ink)" opacity="0.3" />
            <circle className="planet-ward" cx="80" cy="80" r="68" fill="none" stroke="var(--world-lock)" strokeWidth="2" strokeLinecap="round" pathLength={120} strokeDasharray="2 3" />
            <g className="planet-lock-body">
              <path d="M70 78V69a10 10 0 0 1 20 0v9" fill="none" stroke="var(--world-art-ink)" strokeWidth="8" />
              <path d="M70 78V69a10 10 0 0 1 20 0v9" fill="none" stroke="var(--world-lock)" strokeWidth="3.5" />
              <rect x="63" y="78" width="34" height="26" rx="6" fill="var(--world-lock)" stroke="var(--world-art-ink)" strokeWidth="2.5" />
              <path d="M69 84h9" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
              <circle cx="80" cy="88.5" r="3.2" fill="var(--world-art-ink)" />
              <path d="M80 89v7" fill="none" stroke="var(--world-art-ink)" strokeWidth="3" strokeLinecap="round" />
            </g>
          </g>
        ) : null}
      </g>
    </svg>
  );
}
