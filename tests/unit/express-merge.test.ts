import { Group, Mesh, MeshBasicMaterial, NormalBlending, OneFactor, PlaneGeometry, ZeroFactor } from "three";
import { describe, expect, it } from "vitest";

import { GLOW_BLENDING, mergeStatic } from "@/components/express/world/stage/merge";

const pair = (material: MeshBasicMaterial) => {
  const root = new Group();
  root.add(new Mesh(new PlaneGeometry(1, 1), material), new Mesh(new PlaneGeometry(1, 1), material));
  mergeStatic(root, new Set(), []);
  return root.children.length;
};

describe("glows over a backdrop", () => {
  it("adds colour without writing opacity", () => {
    expect(GLOW_BLENDING.blendDst).toBe(OneFactor);
    expect(GLOW_BLENDING.blendSrcAlpha).toBe(ZeroFactor);
    expect(GLOW_BLENDING.blendDstAlpha).toBe(OneFactor);
  });

  it("still joins glows into one draw, and leaves other blended surfaces alone", () => {
    expect(pair(new MeshBasicMaterial({ transparent: true, ...GLOW_BLENDING }))).toBe(1);
    expect(pair(new MeshBasicMaterial({ transparent: true, blending: NormalBlending }))).toBe(2);
  });
});

describe("hidden scenery", () => {
  it("is not moved out of its hidden group", () => {
    const root = new Group();
    const hidden = new Group();
    hidden.visible = false;
    const material = new MeshBasicMaterial();
    hidden.add(new Mesh(new PlaneGeometry(1, 1), material), new Mesh(new PlaneGeometry(1, 1), material));
    root.add(hidden);
    mergeStatic(root, new Set(), []);
    expect(root.children).toEqual([hidden]);
    expect(hidden.children).toHaveLength(2);
  });
});
