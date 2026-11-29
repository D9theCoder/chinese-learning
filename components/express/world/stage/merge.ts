import { AdditiveBlending, Matrix4, Mesh, type BufferGeometry, type Material, type Object3D } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Draws still scenery in about as few calls as it has materials. A region lays
 * out dozens of prop clones, each several meshes of its own; once placed they
 * never move, so their geometry is baked into `root`'s space and joined.
 *
 * Subtrees in `moving` are left alone, and so is anything whose look depends on
 * being its own draw: instanced or skinned meshes, material lists, blended
 * (non-additive) surfaces and mirrored transforms.
 */
export function mergeStatic(root: Object3D, moving: ReadonlySet<Object3D>, disposables: { dispose(): void }[]) {
  root.updateMatrixWorld(true);
  const toRoot = new Matrix4().copy(root.matrixWorld).invert();
  const batches = new Map<string, Mesh<BufferGeometry, Material>[]>();
  const visit = (object: Object3D) => {
    if (moving.has(object)) return;
    for (const child of object.children) visit(child);
    const mesh = object as Mesh<BufferGeometry, Material> & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.children.length || !mesh.visible) return;
    const material = mesh.material;
    if (Array.isArray(material) || (material.transparent && material.blending !== AdditiveBlending)) return;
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
