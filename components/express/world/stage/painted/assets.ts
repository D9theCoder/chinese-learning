/**
 * The painted art one screen needs: a world's shared set and, for a trail, the
 * chapter's own sheet and ground, or, for a landing map, the world's map sheet
 * and water.
 */
import { Assets, type Spritesheet, type Texture, type TextureSource } from "pixi.js";
import { chapterArt, sharedArt } from "@/lib/express/world/art";
import type { Frame, Frames } from "./layout";

export type Sheet = { textures: Readonly<Record<string, Texture>> };

type Pack = {
  sheet: Sheet;
  frames: Frames;
  path: Texture;
  urls: string[];
  /** The textures only this pack draws with, and those the world's other packs use too. */
  own: TextureSource[];
  shared: TextureSource[];
};
export type TrailPack = Pack & { ground: Texture };
export type MapPack = Pack & { water: Texture };

/** A sheet's frames in CSS px, with the lantern lights its JSON carries. */
function framesOf(sheet: Spritesheet): Record<string, Frame> {
  const lights = (sheet.data as { lights?: Record<string, [number, number][]> }).lights ?? {};
  const frames: Record<string, Frame> = {};
  for (const [name, texture] of Object.entries(sheet.textures)) {
    frames[name] = { w: texture.width, h: texture.height, ax: texture.defaultAnchor?.x ?? 0.5, ay: texture.defaultAnchor?.y ?? 1, lights: lights[name] };
  }
  return frames;
}

/** Painted at two texels per CSS px and drawn smaller: mipmaps keep them clean. */
function mipmapped(textures: readonly Texture[]) {
  for (const source of new Set(textures.map((texture) => texture.source))) source.autoGenerateMipmaps = true;
}

function join(...sheets: Spritesheet[]) {
  const textures: Record<string, Texture> = {};
  const frames: Record<string, Frame> = {};
  for (const sheet of sheets) {
    Object.assign(textures, sheet.textures);
    Object.assign(frames, framesOf(sheet));
  }
  mipmapped(Object.values(textures));
  return { sheet: { textures }, frames };
}

const repeating = (texture: Texture) => {
  texture.source.style.addressMode = "repeat";
  mipmapped([texture]);
};

export async function loadTrailPack(planetId: string, chapter: string): Promise<TrailPack> {
  const shared = sharedArt(planetId);
  const own = chapterArt(planetId, chapter);
  const urls = [`${own}/atlas.json`, `${own}/ground.webp`];
  const [common, sheet, ground, path] = await Promise.all([
    Assets.load<Spritesheet>(`${shared}/atlas.json`),
    Assets.load<Spritesheet>(urls[0]),
    Assets.load<Texture>(urls[1]),
    Assets.load<Texture>(`${shared}/path.webp`),
  ]);
  repeating(path);
  mipmapped([ground]);
  return { ...join(common, sheet), ground, path, urls, own: [sheet.textureSource, ground.source], shared: [common.textureSource, path.source] };
}

export async function loadMapPack(planetId: string): Promise<MapPack> {
  const shared = sharedArt(planetId);
  const urls = [`${shared}/map.json`, `${shared}/water.webp`];
  const [common, sheet, water, path] = await Promise.all([
    Assets.load<Spritesheet>(`${shared}/atlas.json`),
    Assets.load<Spritesheet>(urls[0]),
    Assets.load<Texture>(urls[1]),
    Assets.load<Texture>(`${shared}/path.webp`),
  ]);
  repeating(path);
  mipmapped([water]);
  return { ...join(common, sheet), water, path, urls, own: [sheet.textureSource, water.source], shared: [common.textureSource, path.source] };
}

/**
 * Lets a pack go; call it inside the host's `run`. The GPU copies go at once.
 * The asset cache destroys the files later, outside the host, with nothing of
 * theirs left on the GPU.
 */
export function unloadPack(pack: Pack) {
  for (const source of pack.own) source.unload();
  void Assets.unload(pack.urls);
}
