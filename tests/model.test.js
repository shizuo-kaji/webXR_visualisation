import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { prepareModel, applyAppearance, disposeModel, validateGLB, loadModel } from '../src/model.js';

test('all bundled GLBs normalize to a centered, finite 1.6-unit model', async () => {
  const directory = new URL('../constant_curvature_polyhedra/', import.meta.url);
  const files = (await readdir(directory)).filter((file) => file.endsWith('.glb'));
  assert.equal(files.length, 11);
  for (const file of files) {
    const bytes = await readFile(new URL(file, directory));
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const result = prepareModel(gltf.scene);
    const bounds = new THREE.Box3().setFromObject(result.object, true);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    assert.ok(center.length() < 1e-6, `${file}: centered`);
    assert.ok(Math.abs(Math.max(size.x, size.y, size.z) - 1.6) < 1e-6, `${file}: normalized`);
    assert.ok(result.triangles > 0, `${file}: triangles`);
    assert.ok(result.meshes > 0, `${file}: meshes`);
    assert.deepEqual(result.object.scale.toArray(), [1, 1, 1]);
    result.dispose();
  }
});

test('display modes restore opaque depth writing and keep edge visibility consistent', () => {
  const scene = new THREE.Group();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
  const { object, dispose } = prepareModel(scene);
  let mesh;
  let outline;
  object.traverse((child) => {
    if (child.isMesh) mesh = child;
    if (child.userData.viewerEdges) outline = child;
  });
  applyAppearance(object, { mode: 'xray', edges: true, color: '#ffaa00' });
  assert.equal(mesh.material.opacity, 0.35);
  assert.equal(mesh.material.depthWrite, false);
  assert.equal(mesh.material.transparent, true);
  assert.equal(mesh.material.color.getHexString(), 'ffaa00');
  applyAppearance(object, { mode: 'wireframe', edges: true });
  assert.equal(mesh.material.wireframe, true);
  assert.equal(outline.visible, false);
  applyAppearance(object, { mode: 'surface', edges: false });
  assert.equal(mesh.material.wireframe, false);
  assert.equal(mesh.material.opacity, 1);
  assert.equal(mesh.material.transparent, false);
  assert.equal(mesh.material.depthWrite, true);
  assert.equal(outline.visible, false);
  dispose();
});

test('shared geometry, materials, and textures are disposed once, even on repeated cleanup', () => {
  const geometry = new THREE.BoxGeometry();
  const texture = new THREE.Texture();
  const material = new THREE.MeshBasicMaterial({ map: texture });
  const scene = new THREE.Group();
  scene.add(new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material));
  const counts = { geometry: 0, texture: 0, material: 0 };
  for (const [key, resource] of Object.entries({ geometry, texture, material })) {
    resource.addEventListener('dispose', () => counts[key]++);
  }
  disposeModel(scene);
  disposeModel(scene);
  assert.deepEqual(counts, { geometry: 1, texture: 1, material: 1 });
});

test('invalid and empty geometry fail with cleanup', () => {
  assert.throws(() => prepareModel(new THREE.Group()), { code: 'empty' });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([NaN, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  let disposed = false;
  geometry.addEventListener('dispose', () => { disposed = true; });
  assert.throws(() => prepareModel(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())), { code: 'vertices' });
  assert.equal(disposed, true);
});

test('GLB validation accepts bundled models and rejects external resources before loading', async () => {
  const bytes = await readFile(new URL('../constant_curvature_polyhedra/flat_torus.glb', import.meta.url));
  const valid = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  assert.ok(validateGLB(valid).meshes.length);
  assert.throws(() => validateGLB(new ArrayBuffer(8)), /GLB/);
  const json = JSON.stringify({ asset: { version: '2.0' }, buffers: [{ uri: 'https://example.invalid/model.bin', byteLength: 12 }] });
  const padded = json.padEnd(Math.ceil(json.length / 4) * 4, ' ');
  const encoded = new TextEncoder().encode(padded);
  const buffer = new ArrayBuffer(20 + encoded.length);
  const header = new DataView(buffer);
  header.setUint32(0, 0x46546c67, true);
  header.setUint32(4, 2, true);
  header.setUint32(8, buffer.byteLength, true);
  header.setUint32(12, encoded.length, true);
  header.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(buffer, 20).set(encoded);
  assert.throws(() => validateGLB(buffer), { code: 'external' });
});

test('a replaced load can be cancelled before reading or allocating a model', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(loadModel('data:application/octet-stream;base64,AA==', { signal: controller.signal }), { name: 'AbortError' });
});

test('self-contained loading completes through fetch, validation, parsing, and normalization', async () => {
  const bytes = await readFile(new URL('../constant_curvature_polyhedra/Orientable_g2_v24.glb', import.meta.url));
  const progress = [];
  const result = await loadModel(`data:model/gltf-binary;base64,${bytes.toString('base64')}`, { onProgress: value => progress.push(value) });
  assert.ok(result.triangles > 0);
  assert.equal(progress.at(-1), 1);
  const box = new THREE.Box3().setFromObject(result.object, true);
  assert.ok(box.getCenter(new THREE.Vector3()).length() < 1e-6);
  result.dispose();
});
