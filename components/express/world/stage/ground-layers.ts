import type { DioramaLayer } from "./diorama";

/**
 * The stage's one diorama slot, over whichever layers have loaded: the 3D
 * region and the painted one each draw only the trails that are theirs.
 */
export function combineDioramas(layers: readonly DioramaLayer[]): DioramaLayer {
  return {
    // Every layer measures and steps, so no `some` here: it would stop early.
    measure: () => layers.reduce((changed, layer) => layer.measure() || changed, false),
    step: (dt) => layers.reduce((moving, layer) => layer.step(dt) || moving, false),
    draw: (time) => layers.forEach((layer) => layer.draw(time)),
    settle: () => layers.forEach((layer) => layer.settle()),
    setMotion: (allowed) => layers.forEach((layer) => layer.setMotion(allowed)),
    resize: (width, height, dpr) => layers.forEach((layer) => layer.resize(width, height, dpr)),
    restore: () => layers.forEach((layer) => layer.restore()),
    active: () => layers.some((layer) => layer.active()),
    dispose: () => layers.forEach((layer) => layer.dispose()),
  };
}
