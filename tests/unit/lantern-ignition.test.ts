import { Color, Mesh, MeshToonMaterial, PlaneGeometry, ShaderMaterial } from "three";
import { describe, expect, it } from "vitest";
import { applyIgnition, type Ignition } from "@/components/express/world/stage/diorama";

function lantern(progress: number): Ignition {
  const material = new MeshToonMaterial();
  const halo = new ShaderMaterial({ uniforms: { uStrength: { value: 0.9 } } });
  return {
    leg: 0,
    delay: 0,
    progress,
    papers: [{ material, color: new Color("#ffcf7a"), glow: 1.4 }],
    halos: [{ mesh: new Mesh(new PlaneGeometry(1, 1), halo), material: halo, scale: 0.9 }],
  };
}

describe("lantern ignition", () => {
  it("starts dark, with no glow and no halo", () => {
    const ignition = lantern(0);
    applyIgnition(ignition);
    expect(ignition.papers[0].material.color.getHexString()).toBe("7a6a55");
    expect(ignition.papers[0].material.emissiveIntensity).toBe(0);
    expect(ignition.halos[0].material.uniforms.uStrength.value).toBe(0);
  });

  it("flares past its lit glow midway", () => {
    const ignition = lantern(0.5);
    applyIgnition(ignition);
    expect(ignition.papers[0].material.emissiveIntensity).toBeGreaterThan(1.4);
    expect(ignition.halos[0].material.uniforms.uStrength.value).toBeGreaterThan(0.9);
  });

  it("settles exactly on the lit lantern", () => {
    const ignition = lantern(1);
    applyIgnition(ignition);
    expect(ignition.papers[0].material.color.getHexString()).toBe("ffcf7a");
    expect(ignition.papers[0].material.emissiveIntensity).toBeCloseTo(1.4);
    expect(ignition.halos[0].material.uniforms.uStrength.value).toBeCloseTo(0.9);
    expect(ignition.halos[0].mesh.scale.x).toBeCloseTo(0.9);
  });
});
