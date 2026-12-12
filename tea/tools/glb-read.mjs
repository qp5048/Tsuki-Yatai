// Reads a .glb the way GLTFLoader + loadModel (js/stage.js) see it, in Node:
// meshopt-decoded, dequantised positions per mesh, in the normalised root space.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

export async function openThree(threeDir) {
  const THREE = await import(pathToFileURL(join(threeDir, 'build/three.module.js')).href);
  const { MeshoptDecoder } = await import(pathToFileURL(join(threeDir, 'examples/jsm/libs/meshopt_decoder.module.js')).href);
  await MeshoptDecoder.ready;
  return { THREE, MeshoptDecoder };
}

function chunks(file) {
  const b = readFileSync(file);
  const jsonLen = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const bin = new Uint8Array(b.buffer, b.byteOffset + binStart, b.readUInt32LE(20 + jsonLen));
  return { json, bin };
}

function viewBytes({ json, bin }, MeshoptDecoder, index) {
  const v = json.bufferViews[index];
  const ext = v.extensions?.EXT_meshopt_compression;
  if (!ext) return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  const src = bin.subarray(ext.byteOffset || 0, (ext.byteOffset || 0) + ext.byteLength);
  const out = new Uint8Array(ext.count * ext.byteStride);
  MeshoptDecoder.decodeGltfBuffer(out, ext.count, ext.byteStride, src, ext.mode, ext.filter);
  return out;
}

const COMPONENT = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5126: [Float32Array, 1] };

function positions(glb, MeshoptDecoder, accessorIndex) {
  const a = glb.json.accessors[accessorIndex];
  const view = glb.json.bufferViews[a.bufferView];
  const bytes = viewBytes(glb, MeshoptDecoder, a.bufferView);
  const [Type, max] = COMPONENT[a.componentType];
  const stride = (view.extensions?.EXT_meshopt_compression?.byteStride || view.byteStride || Type.BYTES_PER_ELEMENT * 3) / Type.BYTES_PER_ELEMENT;
  const arr = new Type(bytes.buffer, bytes.byteOffset + (a.byteOffset || 0), (a.count - 1) * stride + 3);
  const out = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) {
    for (let k = 0; k < 3; k++) {
      const q = arr[i * stride + k];
      out[i * 3 + k] = a.normalized ? Math.max(q / max, -1) : q;
    }
  }
  return { out, min: a.min, max: a.max, normalized: a.normalized, scale: a.normalized ? 1 / max : 1 };
}

// Returns { meshes: [{ name, points: Float32Array (root space) }], scale, offset }
// matching loadModel(name, size, drop) in js/stage.js, including its
// non-precise Box3.setFromObject (geometry boxes transformed by matrixWorld).
export function readModel({ THREE, MeshoptDecoder }, file, size, drop = () => false) {
  const glb = chunks(file);
  const { json } = glb;
  const meshes = [];
  const walk = (index, parent) => {
    const n = json.nodes[index];
    const m = new THREE.Matrix4();
    if (n.matrix) m.fromArray(n.matrix);
    else m.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
    const world = parent.clone().multiply(m);
    if (n.mesh !== undefined && !drop(n.name || '')) {
      for (const prim of json.meshes[n.mesh].primitives) {
        const p = positions(glb, MeshoptDecoder, prim.attributes.POSITION);
        const box = new THREE.Box3(new THREE.Vector3(...p.min).multiplyScalar(p.scale), new THREE.Vector3(...p.max).multiplyScalar(p.scale));
        meshes.push({ name: n.name, local: p.out, world, box: box.applyMatrix4(world) });
      }
    }
    (n.children || []).forEach((c) => walk(c, world));
  };
  json.scenes[json.scene || 0].nodes.forEach((i) => walk(i, new THREE.Matrix4()));

  const box = new THREE.Box3();
  meshes.forEach((m) => box.union(m.box));
  const dims = box.getSize(new THREE.Vector3());
  const k = size / Math.max(dims.x, dims.y, dims.z);
  const offset = new THREE.Vector3(-(box.min.x + dims.x / 2) * k, -box.min.y * k, -(box.min.z + dims.z / 2) * k);
  const v = new THREE.Vector3();
  const toRoot = (x, y, z) => v.set(x, y, z).multiplyScalar(k).add(offset);
  for (const m of meshes) {
    const pts = new Float32Array(m.local.length);
    for (let i = 0; i < pts.length; i += 3) {
      v.set(m.local[i], m.local[i + 1], m.local[i + 2]).applyMatrix4(m.world).multiplyScalar(k).add(offset);
      pts[i] = v.x; pts[i + 1] = v.y; pts[i + 2] = v.z;
    }
    m.points = pts;
  }
  return { meshes, scale: k, offset, toRoot: (x, y, z) => toRoot(x, y, z).toArray() };
}
