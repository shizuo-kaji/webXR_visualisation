import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { translate } from './i18n.js';

export class ModelError extends Error {
  constructor(code, params = {}) {
    super(translate('en', `error.${code}`, params));
    this.name = 'ModelError';
    this.code = code;
    this.params = params;
  }
}

const VIEWER_SIZE = 1.6;
const DEFAULT_COLOR = '#75ddd0';
const disposedResources = new WeakSet();

function disposeOnce(resource) {
  if (!resource || disposedResources.has(resource)) return;
  disposedResources.add(resource);
  resource.dispose();
}

function disposeMaterials(materials) {
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value?.isTexture) disposeOnce(value);
    }
    disposeOnce(material);
  }
}

/** Release all GPU resources owned by a loaded model, including its edge lines. */
export function disposeModel(object) {
  if (!object) return;
  const geometries = new Set();
  const materials = new Set();
  object.traverse((child) => {
    if (child.geometry) geometries.add(child.geometry);
    if (child.material) {
      for (const material of [].concat(child.material)) materials.add(material);
    }
  });
  for (const geometry of geometries) disposeOnce(geometry);
  disposeMaterials(materials);
  object.removeFromParent();
}

/** Normalize a detached glTF scene without modifying its original vertex data. */
export function prepareModel(source) {
  try {
    const meshList = [];
    const previousMaterials = new Set();
    let triangles = 0;
    source.traverse((child) => {
      if (!child.isMesh) return;
      const position = child.geometry?.getAttribute('position');
      if (!position || position.count === 0) return;
      for (let i = 0; i < position.count; i++) {
        if (![position.getX(i), position.getY(i), position.getZ(i)].every(Number.isFinite)) {
          throw new ModelError('vertices');
        }
      }
      triangles += (child.geometry.index?.count ?? position.count) / 3;
      meshList.push(child);
      for (const material of [].concat(child.material || [])) previousMaterials.add(material);
    });
    if (!meshList.length || triangles < 1) throw new ModelError('empty');

    source.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(source, true);
    const originalSize = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const maxDimension = Math.max(originalSize.x, originalSize.y, originalSize.z);
    if (!Number.isFinite(maxDimension) || maxDimension <= 1e-10) {
      throw new ModelError('bounds');
    }

    for (const mesh of meshList) {
      if (!mesh.geometry.getAttribute('normal')) mesh.geometry.computeVertexNormals();
      mesh.material = new THREE.MeshStandardMaterial({
        color: DEFAULT_COLOR,
        roughness: 0.62,
        metalness: 0.12,
        side: THREE.DoubleSide,
        flatShading: true,
        vertexColors: Boolean(mesh.geometry.getAttribute('color')),
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry, 15),
        new THREE.LineBasicMaterial({ color: '#163f40', transparent: true, opacity: 0.72 }),
      );
      edges.userData.viewerEdges = true;
      // Edge lines are decoration, not additional grab targets.
      edges.raycast = () => {};
      mesh.add(edges);
    }
    disposeMaterials(previousMaterials);

    const normalized = new THREE.Group();
    const factor = VIEWER_SIZE / maxDimension;
    normalized.scale.setScalar(factor);
    normalized.position.copy(center).multiplyScalar(-factor);
    normalized.add(source);
    const object = new THREE.Group();
    object.name = 'normalized-model';
    object.add(normalized);
    object.updateMatrixWorld(true);
    return {
      object,
      triangles: Math.floor(triangles),
      meshes: meshList.length,
      originalSize,
      dispose: () => disposeModel(object),
    };
  } catch (error) {
    disposeModel(source);
    throw error;
  }
}

/** Reject external dependencies before the GLTF loader can request them. */
export function validateGLB(buffer) {
  const view = new DataView(buffer);
  if (view.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) {
    throw new ModelError('format');
  }
  if (view.getUint32(8, true) !== view.byteLength) throw new ModelError('corrupt');
  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== 0x4e4f534a || jsonLength > view.byteLength - 20) {
    throw new ModelError('metadata');
  }
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
  for (const resource of [...(json.buffers || []), ...(json.images || [])]) {
    if (resource.uri !== undefined && !/^data:/i.test(resource.uri)) {
      throw new ModelError('external');
    }
  }
  return json;
}

/** Fetch a self-contained GLB; abandoned requests and network stalls are bounded. */
export async function loadModel(url, { onProgress, signal, timeoutMs = 30_000 } = {}) {
  const controller = new AbortController();
  const abort = () => controller.abort(signal.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => controller.abort(new ModelError('timeout')), timeoutMs);
  try {
    onProgress?.(null);
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new ModelError('http', { status: response.status });
    const buffer = await response.arrayBuffer();
    controller.signal.throwIfAborted();
    validateGLB(buffer);
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((resourceURL) => {
      if (!/^(data:|blob:)/i.test(resourceURL)) throw new ModelError('external');
      return resourceURL;
    });
    const gltf = await new GLTFLoader(manager).parseAsync(buffer, '');
    if (controller.signal.aborted) {
      disposeModel(gltf.scene);
      controller.signal.throwIfAborted();
    }
    const result = prepareModel(gltf.scene);
    onProgress?.(1);
    return result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

/** Apply observation settings without rebuilding model geometry. */
export function applyAppearance(object, { mode = 'surface', edges = true, color = DEFAULT_COLOR } = {}) {
  const wireframe = mode === 'wireframe';
  const transparent = mode === 'xray';
  object.traverse((child) => {
    if (child.userData.viewerEdges) {
      child.visible = edges && !wireframe;
      child.material.opacity = transparent ? 0.4 : 0.72;
    } else if (child.isMesh) {
      for (const material of [].concat(child.material)) {
        material.color.set(color);
        material.wireframe = wireframe;
        material.emissive.set(wireframe ? color : '#000000');
        material.emissiveIntensity = wireframe ? 0.65 : 0;
        material.transparent = transparent;
        material.opacity = transparent ? 0.35 : 1;
        material.depthWrite = !transparent;
        material.needsUpdate = true;
      }
    }
  });
}
