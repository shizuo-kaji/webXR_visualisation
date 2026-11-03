import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { XRControls } from '../src/xr.js';

// Exercise XR transforms and controller events without pretending to provide a headset.
const context = {
  fillRect() {}, fillText() {}, measureText(text) { return { width: text.length * 20 }; },
};
globalThis.document = { createElement: () => ({ getContext: () => context }) };

function setup() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.6, 0);
  const modelRoot = new THREE.Group();
  modelRoot.position.set(0, 1.35, -1.5);
  modelRoot.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshBasicMaterial()));
  scene.add(modelRoot, camera);
  const controllers = [new THREE.Group(), new THREE.Group()];
  const grips = [new THREE.Group(), new THREE.Group()];
  const xr = new THREE.EventDispatcher();
  Object.assign(xr, {
    isPresenting: true,
    getController: index => controllers[index],
    getControllerGrip: index => grips[index],
    getCamera: () => camera,
  });
  const sessionChanges = [];
  const actions = [];
  const controls = { enabled: true };
  const input = new XRControls({
    renderer: { xr }, scene, camera, controls, modelRoot,
    onSessionChange: active => sessionChanges.push(active),
    onPrevious: () => actions.push('previous'),
    onNext: () => actions.push('next'),
    onReset: () => actions.push('reset'),
    onCycleMode: () => actions.push('mode'),
  });
  for (let i = 0; i < 2; i++) {
    grips[i].position.set(i ? 0.3 : -0.3, 1.35, -1.5);
    controllers[i].position.set(i ? 0.3 : -0.3, 1.35, 0);
    controllers[i].dispatchEvent({ type: 'connected', data: {
      handedness: i ? 'right' : 'left', gamepad: { axes: [0, 0, 0, 0] },
    } });
  }
  scene.updateMatrixWorld(true);
  return { scene, camera, modelRoot, controllers, grips, xr, controls, input, sessionChanges, actions };
}

function close(actual, expected) { assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} ≠ ${expected}`); }

test('grip holds the model without jumping; disconnect safely releases it', () => {
  const { input, modelRoot, grips, controllers, scene } = setup();
  controllers[0].dispatchEvent({ type: 'squeezestart' });
  assert.equal(modelRoot.parent, grips[0]);
  close(modelRoot.getWorldPosition(new THREE.Vector3()).z, -1.5);
  grips[0].position.x += 0.4;
  close(modelRoot.getWorldPosition(new THREE.Vector3()).x, 0.4);
  controllers[0].dispatchEvent({ type: 'disconnected' });
  assert.equal(modelRoot.parent, scene);
  assert.equal(input.isHolding, false);
  close(modelRoot.position.x, 0.4);
  input.dispose();
});

test('two hands scale around their midpoint and release transfers ownership', () => {
  const { input, modelRoot, grips, controllers, scene } = setup();
  controllers[0].dispatchEvent({ type: 'squeezestart' });
  controllers[1].dispatchEvent({ type: 'squeezestart' });
  assert.equal(modelRoot.parent, scene);
  grips[0].position.x = -0.6;
  grips[1].position.x = 0.6;
  input.update(1 / 90);
  close(modelRoot.scale.x, 2);
  close(modelRoot.position.x, 0);
  grips[0].position.x = -3;
  grips[1].position.x = 3;
  input.update(1 / 90);
  close(modelRoot.scale.x, 3);
  controllers[0].dispatchEvent({ type: 'squeezeend' });
  assert.equal(modelRoot.parent, grips[1]);
  input.release();
  assert.equal(modelRoot.parent, scene);
  close(modelRoot.scale.x, 3);
  assert.equal(input.isHolding, false);
  input.dispose();
});

test('session lifecycle restores desktop controls and releases grabbed models', () => {
  const { input, xr, controls, modelRoot, controllers, scene, sessionChanges } = setup();
  xr.dispatchEvent({ type: 'sessionstart' });
  assert.equal(controls.enabled, false);
  assert.deepEqual(sessionChanges, []);
  input.update(1 / 90);
  assert.deepEqual(sessionChanges, [true]);
  assert.equal(input.panel.visible, true);
  controllers[0].dispatchEvent({ type: 'squeezestart' });
  xr.dispatchEvent({ type: 'sessionend' });
  assert.equal(controls.enabled, true);
  assert.equal(input.panel.visible, false);
  assert.equal(modelRoot.parent, scene);
  assert.deepEqual(sessionChanges, [true, false]);
  input.dispose();
});

test('thumbstick navigation is latched until recentered; scaling uses elapsed time', () => {
  const first = setup();
  first.input.hands[0].source.gamepad.axes[2] = 1;
  first.input.update(1 / 90);
  first.input.update(1 / 90);
  assert.deepEqual(first.actions, ['next']);
  first.input.hands[0].source.gamepad.axes[2] = 0;
  first.input.update(1 / 90);
  first.input.hands[0].source.gamepad.axes[2] = -1;
  first.input.update(1 / 90);
  assert.deepEqual(first.actions, ['next', 'previous']);
  first.input.hands[0].source.gamepad.axes[2] = 0;
  first.input.hands[1].source.gamepad.axes[3] = -0.5;
  for (let i = 0; i < 90; i++) first.input.update(1 / 90);
  const second = setup();
  second.input.hands[1].source.gamepad.axes[3] = -0.5;
  for (let i = 0; i < 60; i++) second.input.update(1 / 60);
  close(first.modelRoot.scale.x, second.modelRoot.scale.x);
  first.input.dispose();
  second.input.dispose();
});

test('trigger selects the world-space panel via UV coordinates', () => {
  const { input, controllers, xr, actions } = setup();
  xr.dispatchEvent({ type: 'sessionstart' });
  input.update(1 / 90);
  const button = input.buttons.find(item => item.action === 'reset');
  const point = new THREE.Vector3(
    ((button.x + button.width / 2) / 1536 - 0.5) * 1.28,
    (0.5 - (button.y + button.height / 2) / 480) * (1.28 * 480 / 1536), 0,
  );
  input.panel.localToWorld(point);
  controllers[0].position.set(0, 1.3, 0);
  // A controller's aiming ray points along its local -Z.
  controllers[0].quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(
    controllers[0].position, point, new THREE.Vector3(0, 1, 0),
  ));
  controllers[0].dispatchEvent({ type: 'selectstart' });
  assert.deepEqual(actions, ['reset']);
  input.dispose();
});

test('tracking loss releases a held model without requiring a disconnect event', () => {
  const { input, controllers, grips, modelRoot, scene } = setup();
  controllers[0].dispatchEvent({ type: 'squeezestart' });
  assert.equal(input.isHolding, true);
  grips[0].visible = false;
  input.update(1 / 90);
  assert.equal(modelRoot.parent, scene);
  assert.equal(input.isHolding, false);
  input.dispose();
});

test('display mode is actionable in VR and panel state accepts partial updates', () => {
  const { input, actions } = setup();
  input.runAction('mode');
  assert.deepEqual(actions, ['mode']);
  input.setDisplayState({ mode: 'wireframe', rotate: true });
  input.setDisplayState({ edges: false });
  assert.deepEqual(input.displayState, { mode: 'wireframe', rotate: true, edges: false });
  input.dispose();
});

test('VR panel follows language changes without altering the held model', () => {
  const { input, modelRoot } = setup();
  const labels = [];
  input.context.fillText = text => labels.push(text);
  const position = modelRoot.position.clone();
  input.setLanguage('ja');
  assert.ok(labels.includes('前へ'));
  assert.ok(labels.includes('表示'));
  assert.ok(labels.includes('VR を終了'));
  labels.length = 0;
  input.setLanguage('en');
  assert.ok(labels.includes('Previous'));
  assert.ok(labels.includes('Exit VR'));
  assert.deepEqual(modelRoot.position, position);
  input.dispose();
});
