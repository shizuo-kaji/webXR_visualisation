import { mkdir, copyFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, 'node_modules/three');
const target = path.join(root, 'vendor/three');
const version = JSON.parse(await readFile(path.join(source, 'package.json'), 'utf8')).version;
if (version !== '0.180.0') throw new Error(`Review the vendor list before updating Three.js (${version}).`);
const files = new Map([
  ['build/three.module.min.js', 'three.module.min.js'],
  ['build/three.core.min.js', 'three.core.min.js'],
  ['examples/jsm/controls/OrbitControls.js', 'addons/controls/OrbitControls.js'],
  ['examples/jsm/loaders/GLTFLoader.js', 'addons/loaders/GLTFLoader.js'],
  ['examples/jsm/utils/BufferGeometryUtils.js', 'addons/utils/BufferGeometryUtils.js'],
  ['LICENSE', 'LICENSE'],
]);
for (const [from, to] of files) {
  await mkdir(path.dirname(path.join(target, to)), { recursive: true });
  await copyFile(path.join(source, from), path.join(target, to));
}
console.log(`Vendored Three.js ${version}: ${files.size} files. No CDN is needed at runtime.`);
