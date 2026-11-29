import {
  AdditiveBlending,
  CustomBlending,
  Matrix4,
  Mesh,
  OneFactor,
  SrcAlphaFactor,
  ZeroFactor,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Blending for a glow: it adds its colour and leaves the picture's opacity as
 * it was. A cached still has see-through holes where a live backdrop (the sea)
 * shows; plain additive blending would fill a glow's whole square with black there.
 */
export const GLOW_BLENDING = {
  blending: CustomBlending,
  blendSrc: SrcAlphaFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;

/** Only adds light, so it looks the same in whatever order it is drawn. */
const addsLight = (material: Material) =>
  material.blending === AdditiveBlending || (material.blending === CustomBlending && material.blendDst === OneFactor);

/**
 * Draws still scenery in about as few calls as it has materials. A region lays
 * out dozens of prop clones, each several meshes of its own; once placed they
 * never move, so their geometry is baked into `root`'s space and joined.
 *
 * Subtrees in `moving` are left alone, and so is anything whose look depends on
 * being its own draw: instanced or skinned meshes, material lists, blended
 * surfaces (other than glows) and mirrored transforms.
 */
export function mergeStatic(root: Object3D, moving: ReadonlySet<Object3D>, disposables: { dispose(): void }[]) {
  root.updateMatrixWorld(true);
  const toRoot = new Matrix4().copy(root.matrixWorld).invert();
  const batches = new Map<string, Mesh<BufferGeometry, Material>[]>();
  const visit = (object: Object3D) => {
    // A hidden group below the root stays as it is: moving its meshes up would show them.
    // The root itself may be hidden (the boss merges inside its spare face).
    if (moving.has(object) || (object !== root && !object.visible)) return;
    for (const child of object.children) visit(child);
    const mesh = object as Mesh<BufferGeometry, Material> & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.children.length) return;
    const material = mesh.material;
    if (Array.isArray(material) || (material.transparent && !addsLight(material))) return;
    if (mesh.matrixWorld.determinant() < 0) return;
    const { geometry } = mesh;
    const key = [material.uuid, mesh.renderOrder, geometry.index ? "indexed" : "plain", Object.keys(geometry.attributes).sort()].join("|");
    const batch = batches.get(key);
    if (batch) batch.push(mesh);
    else batches.set(key, [mesh]);
  };
  visit(root);

  const place = new Matrix4();
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((mesh) => mesh.geometry.clone().applyMatrix4(place.multiplyMatrices(toRoot, mesh.matrixWorld)));
    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    // Parts that cannot be joined stay as they were.
    if (!geometry) continue;
    const joined = new Mesh(geometry, meshes[0].material);
    joined.renderOrder = meshes[0].renderOrder;
    for (const mesh of meshes) mesh.removeFromParent();
    root.add(joined);
    disposables.push(geometry);
  }
}
