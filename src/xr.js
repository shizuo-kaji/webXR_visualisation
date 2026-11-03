import * as THREE from 'three';
import { translate, normalizeLanguage } from './i18n.js';

const MIN_SCALE = 0.25;
const MAX_SCALE = 3;
const DEAD_ZONE = 0.18;
const PANEL_WIDTH = 1536;
const PANEL_HEIGHT = 480;

/** Stationary WebXR inspection, with a menu that remains usable inside the headset. */
export class XRControls {
  constructor({ renderer, scene, camera, controls, modelRoot, onPrevious, onNext,
    onReset, onToggleRotation, onToggleEdges, onCycleMode, onScaleChange, onSessionChange }) {
    Object.assign(this, { renderer, scene, camera, controls, modelRoot,
      onPrevious, onNext, onReset, onToggleRotation, onToggleEdges, onCycleMode,
      onScaleChange, onSessionChange });
    this.hands = [];
    this.grabs = [];
    this.gesture = null;
    this.listeners = [];
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 5;
    this.bounds = new THREE.Box3();
    this.rotationMatrix = new THREE.Matrix4();
    this.positionA = new THREE.Vector3();
    this.positionB = new THREE.Vector3();
    this.label = 'Polyhedra';
    this.language = 'en';
    this.displayState = { rotate: false, edges: true, mode: 'surface' };
    this.hovered = new Set();
    this.panel = this.createPanel();
    scene.add(this.panel);

    for (let index = 0; index < 2; index++) this.createHand(index);
    this.listen(renderer.xr, 'sessionstart', () => {
      this.wasControlsEnabled = controls.enabled;
      controls.enabled = false;
      this.pendingPlacement = true;
    });
    this.listen(renderer.xr, 'sessionend', () => {
      this.release();
      this.pendingPlacement = false;
      this.panel.visible = false;
      this.hovered.clear();
      this.hands.forEach(hand => { hand.navigationLatched = false; });
      controls.enabled = this.wasControlsEnabled ?? true;
      this.onSessionChange?.(false);
    });
  }

  get isHolding() { return this.grabs.length > 0; }

  listen(target, type, listener) {
    target.addEventListener(type, listener);
    this.listeners.push(() => target.removeEventListener(type, listener));
  }

  createHand(index) {
    const controller = this.renderer.xr.getController(index);
    const grip = this.renderer.xr.getControllerGrip(index);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(), new THREE.Vector3(0, 0, -1),
      ]),
      new THREE.LineBasicMaterial({ color: 0x70ded1, transparent: true, opacity: 0.65 }),
    );
    line.scale.z = 3;
    controller.add(line);
    const handle = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.019, 0.07, 3, 8),
      new THREE.MeshStandardMaterial({ color: 0x91b4b9, roughness: 0.4 }),
    );
    handle.rotation.x = Math.PI / 2;
    grip.add(handle);
    this.scene.add(controller, grip);
    const hand = { controller, grip, line, handle, source: null, navigationLatched: false };
    this.hands.push(hand);
    this.listen(controller, 'connected', event => { hand.source = event.data; });
    this.listen(controller, 'disconnected', () => {
      this.endGrab(hand);
      hand.source = null;
      hand.navigationLatched = false;
    });
    this.listen(controller, 'squeezestart', () => this.startGrab(hand));
    this.listen(controller, 'squeezeend', () => this.endGrab(hand));
    this.listen(controller, 'selectstart', () => {
      if (!this.renderer.xr.isPresenting || !this.panel.visible) return;
      const action = this.panelHit(hand)?.action;
      if (action) {
        this.runAction(action);
        this.pulse(hand);
      }
    });
  }

  pulse(hand) {
    const actuator = hand.source?.gamepad?.hapticActuators?.[0];
    try { actuator?.pulse(0.25, 35)?.catch(() => {}); } catch { /* Optional hardware feature. */ }
  }

  setRay(hand) {
    hand.controller.updateWorldMatrix(true, false);
    this.rotationMatrix.extractRotation(hand.controller.matrixWorld);
    this.raycaster.ray.origin.setFromMatrixPosition(hand.controller.matrixWorld);
    this.raycaster.ray.direction.set(0, 0, -1).applyMatrix4(this.rotationMatrix).normalize();
  }

  panelHit(hand) {
    if (!this.panel.visible) return null;
    this.setRay(hand);
    this.panel.updateWorldMatrix(true, false);
    const hit = this.raycaster.intersectObject(this.panel, false)[0];
    if (!hit) return null;
    const x = hit.uv.x * PANEL_WIDTH;
    const y = (1 - hit.uv.y) * PANEL_HEIGHT;
    const button = this.buttons.find(item => x >= item.x && x <= item.x + item.width
      && y >= item.y && y <= item.y + item.height);
    return { distance: hit.distance, action: button?.action };
  }

  startGrab(hand) {
    if (!this.renderer.xr.isPresenting || !hand.source || !this.modelRoot.visible
      || !this.modelRoot.children.length || this.grabs.includes(hand)) return;
    this.modelRoot.updateWorldMatrix(true, true);
    hand.grip.getWorldPosition(this.positionA);
    this.bounds.setFromObject(this.modelRoot);
    const near = this.bounds.distanceToPoint(this.positionA) <= 0.3;
    this.setRay(hand);
    const hit = this.raycaster.intersectObject(this.modelRoot, true)
      .find(intersection => intersection.object.isMesh && intersection.object.visible);
    if (!near && !hit) return;
    // The grip space is the physical hand; the target-ray space only supplies aiming.
    this.grabs.push(hand);
    if (this.grabs.length === 1) {
      hand.grip.attach(this.modelRoot);
    } else {
      this.scene.attach(this.modelRoot);
      this.beginTwoHandGesture();
    }
    this.pulse(hand);
  }

  beginTwoHandGesture() {
    this.grabs[0].grip.getWorldPosition(this.positionA);
    this.grabs[1].grip.getWorldPosition(this.positionB);
    const vector = this.positionB.clone().sub(this.positionA);
    const distance = vector.length();
    // Nearly coincident hands should not cause a sudden large scale change.
    this.gesture = distance < 0.06 ? null : {
      direction: vector.divideScalar(distance),
      distance,
      scale: this.modelRoot.scale.x,
      quaternion: this.modelRoot.quaternion.clone(),
      offset: this.modelRoot.position.clone().sub(this.positionA.clone().add(this.positionB).multiplyScalar(0.5)),
    };
  }

  endGrab(hand) {
    const index = this.grabs.indexOf(hand);
    if (index < 0) return;
    this.scene.attach(this.modelRoot);
    this.grabs.splice(index, 1);
    this.gesture = null;
    if (this.grabs.length === 1) this.grabs[0].grip.attach(this.modelRoot);
    this.onScaleChange?.(this.modelRoot.scale.x);
  }

  /** Release before replacing geometry, resetting transforms, or ending a session. */
  release() {
    if (this.grabs.length) this.scene.attach(this.modelRoot);
    this.grabs.length = 0;
    this.gesture = null;
  }

  updateGesture() {
    if (this.grabs.length !== 2) return;
    if (!this.gesture) {
      this.beginTwoHandGesture();
      return;
    }
    this.grabs[0].grip.getWorldPosition(this.positionA);
    this.grabs[1].grip.getWorldPosition(this.positionB);
    const direction = this.positionB.clone().sub(this.positionA);
    const distance = direction.length();
    if (distance < 0.02) return;
    const rotation = new THREE.Quaternion().setFromUnitVectors(
      this.gesture.direction, direction.divideScalar(distance),
    );
    const scale = THREE.MathUtils.clamp(
      this.gesture.scale * distance / this.gesture.distance, MIN_SCALE, MAX_SCALE,
    );
    this.modelRoot.scale.setScalar(scale);
    this.modelRoot.quaternion.copy(rotation).multiply(this.gesture.quaternion);
    this.modelRoot.position.copy(this.positionA).add(this.positionB).multiplyScalar(0.5)
      .add(this.gesture.offset.clone().applyQuaternion(rotation).multiplyScalar(scale / this.gesture.scale));
    this.onScaleChange?.(scale);
  }

  updateSticks(delta) {
    for (const hand of this.hands) {
      if (!hand.controller.visible) continue;
      const axes = hand.source?.gamepad?.axes;
      if (!axes || axes.length < 2) continue;
      // xr-standard uses axes 2/3 for a thumbstick, two-axis devices use 0/1.
      const offset = axes.length >= 4 ? 2 : 0;
      const x = axes[offset];
      const y = axes[offset + 1];
      if (hand.source.handedness === 'left') {
        if (Math.abs(x) < 0.3) hand.navigationLatched = false;
        if (Math.abs(x) > 0.75 && !hand.navigationLatched) {
          hand.navigationLatched = true;
          this.runAction(x > 0 ? 'next' : 'previous');
        }
      } else if (hand.source.handedness === 'right' && this.grabs.length < 2) {
        const axis = value => Math.abs(value) <= DEAD_ZONE ? 0
          : Math.sign(value) * (Math.abs(value) - DEAD_ZONE) / (1 - DEAD_ZONE);
        this.modelRoot.rotateY(-axis(x) * delta * 1.4);
        const amount = axis(y);
        if (amount) {
          const scale = THREE.MathUtils.clamp(
            this.modelRoot.scale.x * Math.exp(-amount * delta), MIN_SCALE, MAX_SCALE,
          );
          this.modelRoot.scale.setScalar(scale);
          this.onScaleChange?.(scale);
        }
      }
    }
  }

  placePanel() {
    const head = this.renderer.xr.getCamera();
    const position = new THREE.Vector3();
    const direction = new THREE.Vector3();
    head.getWorldPosition(position);
    head.getWorldDirection(direction);
    direction.y = 0;
    if (direction.lengthSq() < 0.001) direction.set(0, 0, -1);
    direction.normalize();
    this.panel.position.copy(position).addScaledVector(direction, 1.35);
    this.panel.position.y -= 0.62;
    this.panel.lookAt(position);
    this.panel.visible = true;
  }

  update(delta) {
    if (!this.renderer.xr.isPresenting) return;
    if (this.pendingPlacement) {
      this.pendingPlacement = false;
      this.onSessionChange?.(true);
      this.placePanel();
    }
    // Pose loss need not disconnect the input source. Do not leave the model
    // attached to a hand that has stopped being tracked.
    for (const hand of [...this.grabs]) {
      if (!hand.grip.visible) this.endGrab(hand);
    }
    this.updateGesture();
    this.updateSticks(Math.min(delta, 0.05));
    const hovered = new Set();
    for (const hand of this.hands) {
      if (!hand.source) continue;
      const hit = this.panelHit(hand);
      if (hit?.action) hovered.add(hit.action);
      hand.line.scale.z = hit?.distance ?? 3;
      hand.line.material.color.set(hit?.action ? 0xffffff : 0x70ded1);
    }
    if ([...hovered].join() !== [...this.hovered].join()) {
      this.hovered = hovered;
      this.drawPanel();
    }
  }

  runAction(action) {
    const callbacks = {
      previous: this.onPrevious,
      next: this.onNext,
      reset: this.onReset,
      spin: this.onToggleRotation,
      edges: this.onToggleEdges,
      mode: this.onCycleMode,
    };
    if (['previous', 'next', 'reset'].includes(action)) this.release();
    if (action === 'exit') {
      this.renderer.xr.getSession()?.end().catch(() => {});
    } else {
      callbacks[action]?.();
    }
  }

  setLanguage(language) {
    this.language = normalizeLanguage(language);
    this.drawPanel();
  }

  setModelLabel(title) {
    this.label = title;
    this.drawPanel();
  }

  setDisplayState(state) {
    let changed = false;
    for (const key of ['rotate', 'edges', 'mode']) {
      if (state[key] !== undefined && this.displayState[key] !== state[key]) {
        this.displayState[key] = state[key];
        changed = true;
      }
    }
    if (changed) this.drawPanel();
  }

  createPanel() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = PANEL_WIDTH;
    this.canvas.height = PANEL_HEIGHT;
    this.context = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.buttons = [
      ['previous', 'Previous'], ['next', 'Next'], ['reset', 'Reset'],
      ['spin', 'Auto-rotate'], ['edges', 'Edges'], ['mode', 'Display'], ['exit', 'Exit VR'],
    ].map(([action, label], index) => ({
      action, label, x: 40 + index * 210, y: 150, width: 196, height: 104,
    }));
    this.drawPanel();
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(1.28, 1.28 * PANEL_HEIGHT / PANEL_WIDTH),
      new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false }),
    );
    panel.visible = false;
    return panel;
  }

  drawPanel() {
    const t = (key) => translate(this.language, key);
    const ctx = this.context;
    ctx.fillStyle = '#102a32';
    ctx.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);
    ctx.fillStyle = '#77d5c5';
    ctx.font = '500 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(t('xr.header'), 40, 43);
    ctx.fillStyle = '#f2f7f4';
    ctx.font = '600 44px sans-serif';
    let title = this.label;
    while (ctx.measureText(title).width > PANEL_WIDTH - 100 && title.length > 1) title = title.slice(0, -1);
    ctx.fillText(title === this.label ? title : `${title.slice(0, -1)}…`, 40, 107);
    ctx.textAlign = 'center';
    for (const button of this.buttons) {
      const hover = this.hovered.has(button.action);
      const active = (button.action === 'spin' && this.displayState.rotate)
        || (button.action === 'edges' && this.displayState.edges);
      const status = button.action === 'spin' ? (t(this.displayState.rotate ? 'xr.on' : 'xr.off'))
        : button.action === 'edges' ? (t(this.displayState.edges ? 'xr.on' : 'xr.off'))
          : button.action === 'mode' ? t(this.displayState.mode)
            : null;
      ctx.fillStyle = hover ? '#b7f0df' : active ? '#345f60' : '#28464f';
      ctx.fillRect(button.x, button.y, button.width, button.height);
      ctx.fillStyle = hover ? '#102a32' : '#f2f7f4';
      ctx.font = '500 28px sans-serif';
      ctx.fillText(t(`xr.${button.action}`), button.x + button.width / 2, button.y + (status ? 41 : 62));
      if (status) {
        ctx.font = '600 24px sans-serif';
        ctx.fillStyle = hover ? '#28464f' : '#a5e7da';
        ctx.fillText(status, button.x + button.width / 2, button.y + 79);
      }
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d1dfdf';
    ctx.font = '28px sans-serif';
    ctx.fillText(t('xr.help1'), 40, 322);
    ctx.fillText(t('xr.help2'), 40, 370);
    ctx.fillStyle = '#91b4b9';
    ctx.font = '24px sans-serif';
    ctx.fillText(t('xr.safety'), 40, 431);
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.release();
    this.listeners.forEach(remove => remove());
    this.listeners.length = 0;
    for (const hand of this.hands) {
      hand.line.removeFromParent();
      hand.line.geometry.dispose();
      hand.line.material.dispose();
      hand.handle.removeFromParent();
      hand.handle.geometry.dispose();
      hand.handle.material.dispose();
      hand.controller.removeFromParent();
      hand.grip.removeFromParent();
    }
    this.panel.removeFromParent();
    this.panel.geometry.dispose();
    this.panel.material.dispose();
    this.texture.dispose();
  }
}
