// The planets' drawing modules, in id order. Shared by the WebP export and its check.
const base = "../components/express/world/art/planets";
const planet = (n, dir, inner, viewBox) => ({ id: `hsk-${n}`, module: `${base}/${dir}/parts.ts`, inner, viewBox });

export const PLANET_SOURCES = [
  planet(1, "hsk-1", "lanternHavenInner", "LANTERN_HAVEN_VIEWBOX"),
  planet(2, "hsk-2", "bambooReachInner", "BAMBOO_REACH_VIEWBOX"),
  planet(3, "hsk-3", "jadeHarbourInner", "JADE_HARBOUR_VIEWBOX"),
  planet(4, "hsk-4", "inkSpireInner", "INK_SPIRE_VIEWBOX"),
  planet(5, "hsk-5", "silkMeadowInner", "SILK_MEADOW_VIEWBOX"),
  planet(6, "hsk-6", "moonArchiveInner", "MOON_ARCHIVE_VIEWBOX"),
];
