import { paintedPlanets } from "@/lib/express/world/art";

/**
 * The colours of each planet's sky, from orbit and from the ground.
 *
 * Orbit (the star chart and a planet's landing): a low-contrast nebula on the
 * `night-deep` ground, tinted with the planet's own hue and gold dust.
 * Ground (a region and its levels): the planet's surface sky at its time of day,
 * far ridges in its land colour, and the motes that drift through its air.
 * Colours are illustration literals, like the rest of the world art.
 */
export type Rgb = readonly [number, number, number];

export type OrbitSky = {
  /** The planet's hue, carried by the nebula's bright lobes. */
  hue: Rgb;
  /** A second, cooler lobe so the nebula never reads as one flat wash. */
  accent: Rgb;
  /**
   * A painted nebula plate (landscape and portrait WebP in `public/world/sky/`)
   * that replaces the procedural nebula once loaded; provenance in
   * `docs/kanban/active/express-living-worlds-26-11-2026/provenance/sky/`.
   */
  plate?: { landscape: string; portrait: string };
};

export type GroundSky = {
  /** Zenith colour. */
  top: Rgb;
  /** Colour just above the horizon. */
  horizon: Rgb;
  /** The sun or moon glow low in the sky. */
  glow: Rgb;
  /** Far ridge colour (the nearer ridge is a darker mix of it). */
  ridge: Rgb;
  /** Drifting motes: lanterns, leaves, spray, ink, petals or snow. */
  mote: Rgb;
  /** +1 motes rise (lanterns), -1 they fall (petals, snow). */
  moteDrift: 1 | -1;
  /** 0 to 1: how many faint stars still show at the zenith (dusk and night). */
  stars: number;
};

export type Biome = { orbit: OrbitSky; ground: GroundSky };

const hex = (value: string): Rgb => {
  const n = Number.parseInt(value.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** The star chart's own sky: teal and gold, belonging to no planet. */
export const chartSky: OrbitSky = {
  hue: hex("#2b6f73"),
  accent: hex("#b4872a"),
  plate: { landscape: "/world/sky/nebula-chart.webp", portrait: "/world/sky/nebula-chart-portrait.webp" },
};

export const biomes: Record<string, Biome> = {
  // Lantern Haven: a dusk river town of paper lanterns.
  "hsk-1": {
    orbit: {
      hue: hex("#3f8f6b"),
      accent: hex("#c9963a"),
      plate: { landscape: "/world/sky/nebula-lantern-haven.webp", portrait: "/world/sky/nebula-lantern-haven-portrait.webp" },
    },
    ground: {
      top: hex("#10233a"),
      horizon: hex("#e39a57"),
      glow: hex("#ffd27a"),
      ridge: hex("#1f3d3a"),
      mote: hex("#ffb35c"),
      moteDrift: 1,
      stars: 0.55,
    },
  },
  // Bamboo Reach: a misty bamboo valley at sunrise.
  "hsk-2": {
    orbit: { hue: hex("#c8423b"), accent: hex("#5d8f3f") },
    ground: {
      top: hex("#24372c"),
      horizon: hex("#f1c9a2"),
      glow: hex("#ffe3b3"),
      ridge: hex("#2f5a37"),
      mote: hex("#a8cf72"),
      moteDrift: -1,
      stars: 0,
    },
  },
  // Jade Harbour: a bright harbour afternoon.
  "hsk-3": {
    orbit: { hue: hex("#3f7fae"), accent: hex("#c9c2a8") },
    ground: {
      top: hex("#1f4f78"),
      horizon: hex("#c3e2e6"),
      glow: hex("#fff4d6"),
      ridge: hex("#4f7186"),
      mote: hex("#f4fbff"),
      moteDrift: 1,
      stars: 0,
    },
  },
  // Ink Spire: ink-wash karst peaks in parchment mist.
  "hsk-4": {
    orbit: { hue: hex("#c9a45c"), accent: hex("#6b6a66") },
    ground: {
      top: hex("#3a3833"),
      horizon: hex("#dccca3"),
      glow: hex("#f6ead0"),
      ridge: hex("#55524b"),
      mote: hex("#2c2b28"),
      moteDrift: -1,
      stars: 0,
    },
  },
  // Silk Meadow: a plum evening over blossom fields.
  "hsk-5": {
    orbit: { hue: hex("#8e4f8f"), accent: hex("#e0a3b4") },
    ground: {
      top: hex("#331f3d"),
      horizon: hex("#f0b6c3"),
      glow: hex("#ffe1e8"),
      ridge: hex("#5a3a5f"),
      mote: hex("#ffc2d4"),
      moteDrift: -1,
      stars: 0.3,
    },
  },
  // Moon Archive: a snowy mountain library under the moon.
  "hsk-6": {
    orbit: { hue: hex("#9aa7b8"), accent: hex("#5b6b80") },
    ground: {
      top: hex("#0c1119"),
      horizon: hex("#5d6c7d"),
      glow: hex("#e8eef6"),
      ridge: hex("#26313f"),
      mote: hex("#f4f7fb"),
      moteDrift: -1,
      stars: 0.9,
    },
  },
};

export function biomeFor(planetId: string | null): Biome {
  return (planetId && biomes[planetId]) || biomes["hsk-1"];
}

const css = ([r, g, b]: Rgb, alpha = 1) =>
  `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${alpha})`;

/**
 * The ground sky as plain CSS, for when the live stage cannot run (no WebGL,
 * or its module failed to load): the planet's sky gradient, its low glow and
 * two ridge colours, so a region never falls back to outer space.
 */
export function groundBackdrop(ground: GroundSky) {
  const near: Rgb = [ground.ridge[0] * 0.55, ground.ridge[1] * 0.55, ground.ridge[2] * 0.55];
  return {
    sky: [
      `radial-gradient(120% 55% at 50% 80%, ${css(ground.glow, 0.5)}, transparent 62%)`,
      `linear-gradient(180deg, ${css(ground.top)} 0%, ${css(ground.horizon)} 82%)`,
    ].join(", "),
    far: css(ground.ridge),
    near: css(near),
  };
}

/**
 * A planet seen from orbit as a 3D globe (the star chart and its landing):
 * the co-worker's equirectangular surface map on a lit sphere, its
 * atmosphere, drifting clouds, warm lights on the night side and, for some,
 * a ring. Provenance of the maps:
 * `docs/kanban/active/express-living-worlds-26-11-2026/provenance/planets/`.
 */
export type GlobeLook = {
  /** Surface maps: `sm` (512 wide) for small globes, `lg` (2048 wide) for a hero. */
  map: { sm: string; lg?: string };
  /** A rendered still for thumbnails and the no-WebGL fallback. */
  still: string;
  atmosphere: Rgb;
  /** 0 to 1: how much cloud drifts over the surface. */
  clouds: number;
  /** 0 to 1: warm lights on the night side (lanterns, lamps, windows). */
  lights: number;
  /** Roll of the planet's axis in radians. */
  tilt: number;
  /**
   * A ring in the equatorial plane, within `inner` to `outer` planet radii.
   * Never a plain Saturn band (owner, 2026-11-27: too like Honkai: Star Rail):
   * `ribbon` is a silk ribbon with four half-twists hung with paper lanterns,
   * `color` on one face and `back` on the other; `ink` is a belt of drifting
   * ink drops in `color`.
   */
  ring?: { inner: number; outer: number; color: Rgb; back?: Rgb; opacity: number; style: "ribbon" | "ink" };
};

const maps = (id: string, lg = false) => ({
  map: { sm: `/world/planets/${id}-sm.webp`, ...(lg ? { lg: `/world/planets/${id}-lg.webp` } : {}) },
  still: `/world/planets/${id}-still.webp`,
});

export const globes: Record<string, GlobeLook> = {
  // Lantern Haven: green river country at dusk, wrapped in a red silk ribbon hung with lanterns.
  "hsk-1": {
    ...maps("hsk-1", true),
    atmosphere: hex("#8fe0bf"),
    clouds: 0.45,
    lights: 1,
    tilt: -0.32,
    ring: { inner: 1.42, outer: 1.78, color: hex("#c8423b"), back: hex("#f1d9a6"), opacity: 0.92, style: "ribbon" },
  },
  "hsk-2": { ...maps("hsk-2"), atmosphere: hex("#c6e8a8"), clouds: 0.7, lights: 0.35, tilt: 0.22 },
  "hsk-3": { ...maps("hsk-3"), atmosphere: hex("#94d2ff"), clouds: 0.55, lights: 0.5, tilt: -0.14 },
  "hsk-4": {
    ...maps("hsk-4"),
    atmosphere: hex("#e2cf9c"),
    clouds: 0.25,
    lights: 0.3,
    tilt: 0.4,
    ring: { inner: 1.3, outer: 1.62, color: hex("#3c4460"), opacity: 0.95, style: "ink" },
  },
  "hsk-5": { ...maps("hsk-5"), atmosphere: hex("#ffc3d9"), clouds: 0.5, lights: 0.4, tilt: -0.24 },
  "hsk-6": { ...maps("hsk-6"), atmosphere: hex("#c9d5ff"), clouds: 0, lights: 0.2, tilt: 0.1 },
};

export function globeFor(planetId: string): GlobeLook {
  return globes[planetId] ?? globes["hsk-1"];
}

/**
 * A planet's regions as a 3D diorama: the co-worker's kit of pads, houses,
 * trees and lanterns (`public/world/models/`, built by `scripts/art/`), the
 * mascot and the region boss, and the ground they stand on. A planet without
 * a kit shows its regions as the flat trail.
 */
export type RegionKit = {
  kit: string;
  mascot: string;
  boss: string;
  /** Ground colours, sRGB hex: grass, its shadowed patches, moss, the path and its walked part. */
  ground: { grass: string; shade: string; moss: string; dirt: string; walked: string };
  /** The dusk light over the region. */
  light: { sky: string; ground: string; sun: string };
  /**
   * The lesson street's evening (sRGB hex): sky and ground fill, the low sun
   * behind the far end, lantern light, and the haze the far houses sink into.
   */
  street: { sky: string; ground: string; sun: string; lamp: string; haze: string };
};

export const regionKits: Record<string, RegionKit> = {
  "hsk-1": {
    kit: "/world/models/lantern-haven-kit.glb",
    mascot: "/world/cast/ge-chan-puppet.json",
    boss: "/world/models/boss-hsk1.glb",
    ground: { grass: "#4f9459", shade: "#3a7550", moss: "#86b562", dirt: "#9a7650", walked: "#e8c27a" },
    light: { sky: "#ffd9a8", ground: "#1f3d3a", sun: "#ffe2b0" },
    street: { sky: "#5570a8", ground: "#2b3a30", sun: "#ffb870", lamp: "#ffb35c", haze: "#1d2b47" },
  },
};

/** Whether a planet's screens are drawn on the stage: from its 3D models or its painted art. */
export const hasDiorama = (planetId: string) => planetId in regionKits || paintedPlanets.has(planetId);

/** Whether a planet has 3D models to draw with, or to fall back to. */
export const hasModels = (planetId: string) => planetId in regionKits;
