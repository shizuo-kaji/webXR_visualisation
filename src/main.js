import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MODELS } from './catalog.js';
import { loadModel, applyAppearance } from './model.js';
import { XRControls } from './xr.js';
import { applyTranslations, localizeModel, restoreLanguage, storeLanguage, translate, normalizeLanguage, MESSAGES } from './i18n.js';

const $ = id => document.getElementById(id);
const $$ = selector => [...document.querySelectorAll(selector)];
const preferenceKey = 'polyhedra-viewer-v1';
let language = restoreLanguage();
const t = (key, params) => translate(language, key, params);
const localized = model => localizeModel(model, language);
let refreshLanguage = () => {};
let errorMessage = null;
let startupFailed = false;
function updateLanguage() {
  applyTranslations(document, language);
  $('language').value = language;
  $('toast').hidden = true;
  refreshLanguage();
  if (errorMessage) $('loading-text').textContent = errorMessage();
  if (startupFailed) {
    $('enter-vr').querySelector('span').textContent = t('vrDisabled');
    $('vr-status').textContent = t('graphicsFailed');
  }
}
$('language').addEventListener('change', event => {
  language = normalizeLanguage(event.target.value);
  storeLanguage(language);
  updateLanguage();
});
updateLanguage();
let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3500);
}
function pressed(button, value) {
  button.setAttribute('aria-pressed', String(value));
  button.classList.toggle('active', value);
}
function showError(message, retry = false) {
  errorMessage = message;
  $('loading').hidden = false;
  $('loading').classList.add('error');
  $('loading').querySelector('.spinner').hidden = true;
  $('loading-text').textContent = message();
  $('retry-button').hidden = !retry;
}

async function main() {
  const state = { mode: 'surface', edges: true, color: '#75ddd0', grid: true, rotate: false,
    filter: 'all', query: '', selected: null, pending: null, loading: false };
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || '{}');
    if (['surface', 'wireframe', 'xray'].includes(saved.mode)) state.mode = saved.mode;
    if (typeof saved.edges === 'boolean') state.edges = saved.edges;
    if (typeof saved.grid === 'boolean') state.grid = saved.grid;
    if ($$('[data-color]').some(button => button.dataset.color === saved.color)) state.color = saved.color;
  } catch { /* Storage can be unavailable in private browsers. */ }

  const viewport = $('viewport');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#111d20');
  scene.fog = new THREE.FogExp2('#111d20', 0.065);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.xr.enabled = true;
  viewport.append(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.02, 80);
  scene.add(camera);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.4;
  controls.maxDistance = 50;
  controls.maxPolarAngle = Math.PI * 0.97;
  controls.target.set(0, 1.35, 0);
  const modelRoot = new THREE.Group();
  scene.add(modelRoot);
  scene.add(new THREE.HemisphereLight('#d9f7f1', '#30444a', 2.4));
  const key = new THREE.DirectionalLight('#e3ffef', 3.3);
  key.position.set(3, 6, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#7fb8d2', 2);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: '#101d20', roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.015;
  scene.add(floor);
  const grid = new THREE.GridHelper(40, 80, '#437574', '#335253');
  grid.material.transparent = true;
  grid.material.opacity = 0.27;
  scene.add(grid);

  let currentModel = null;
  let requestId = 0;
  let activeLoadController;
  let retryModel = null;
  let desktopView = null;
  let vrSupported = false;
  let sessionPending = false;
  let xr;
  const desktopCenter = new THREE.Vector3(0, 1.35, 0);
  const defaultQuaternion = new THREE.Quaternion();

  function savePreferences() {
    try { localStorage.setItem(preferenceKey, JSON.stringify({ mode: state.mode, edges: state.edges, color: state.color, grid: state.grid })); } catch { /* Optional. */ }
  }
  function appearance() {
    if (currentModel) applyAppearance(currentModel.object, state);
    grid.visible = state.grid;
    $$('[data-mode]').forEach(button => pressed(button, button.dataset.mode === state.mode));
    $$('[data-color]').forEach(button => {
      const selected = button.dataset.color === state.color;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('selected', selected);
    });
    pressed($('edges-button'), state.edges);
    pressed($('grid-button'), state.grid);
    xr?.setDisplayState(state);
    savePreferences();
  }
  function updateScale(value) {
    $('model-scale').value = value;
    $('scale-output').value = `${value.toFixed(2)}×`;
  }
  function setRotation(value) {
    state.rotate = value;
    pressed($('rotate-button'), value);
    xr?.setDisplayState({ rotate: value });
  }
  function toggleEdges() { state.edges = !state.edges; appearance(); }

  function fitView(view = 'perspective') {
    if (renderer.xr.isPresenting) return;
    const radius = currentModel
      ? new THREE.Box3().setFromObject(modelRoot).getBoundingSphere(new THREE.Sphere()).radius
      : 1.15 * modelRoot.scale.x;
    // Leave room for the title and observation controls, also on portrait screens.
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
    const distance = radius / Math.sin(Math.min(verticalFov, horizontalFov) / 2) * 1.25;
    const directions = { perspective: [1.8, 1.1, 3.3], front: [0, 0, 1], top: [0, 1, 0.001] };
    const direction = new THREE.Vector3(...directions[view]).normalize();
    controls.target.copy(modelRoot.position);
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    camera.up.set(0, 1, 0);
    camera.lookAt(controls.target);
    controls.update();
    controls.saveState();
  }
  function placeInVR() {
    const head = renderer.xr.getCamera();
    const position = new THREE.Vector3();
    const direction = new THREE.Vector3();
    head.getWorldPosition(position);
    head.getWorldDirection(direction);
    direction.y = 0;
    if (direction.lengthSq() < 0.001) direction.set(0, 0, -1);
    direction.normalize();
    modelRoot.position.copy(position).addScaledVector(direction, 1.7);
    modelRoot.position.y -= 0.1;
    modelRoot.quaternion.copy(defaultQuaternion);
    // Start at a comfortable viewing distance and size.
    modelRoot.scale.setScalar(0.65);
    updateScale(0.65);
  }
  function resetView({ announce = true } = {}) {
    xr?.release();
    setRotation(false);
    modelRoot.quaternion.copy(defaultQuaternion);
    if (renderer.xr.isPresenting) {
      placeInVR();
    } else {
      modelRoot.position.copy(desktopCenter);
      modelRoot.scale.setScalar(1);
      updateScale(1);
      fitView();
    }
    if (announce && !renderer.xr.isPresenting) toast(t('resetDone'));
  }
  function filteredModels() {
    const query = state.query.trim().toLowerCase();
    return MODELS.filter(model => (state.filter === 'all' || model.category === state.filter)
      && `${model.title} ${model.subtitle} ${model.ja.title} ${model.ja.subtitle} ${model.genus} ${model.vertices ?? ''} ${model.file}`.toLowerCase().includes(query));
  }
  const glyphs = [
    '<path d="m3 8 9-5 9 5-3 12H6Z M3 8l15 12M21 8 6 20M12 3v13M3 8l9 8 9-8"/>',
    '<path d="m12 2 10 10-10 10L2 12Z M12 2v20M2 12h20M6 8l12 8M18 8 6 16"/>',
    '<path d="m5 3 14 3 3 12-15 3L2 11Z M5 3l2 18L19 6 2 11l20 7L5 3"/>',
  ];
  function renderLibrary() {
    const models = filteredModels();
    $('model-list').replaceChildren();
    $('model-count').textContent = t('modelCount', { count: models.length });
    $('empty-search').hidden = models.length !== 0;
    for (const model of models) {
      const index = MODELS.indexOf(model);
      const copy = localized(model);
      const button = document.createElement('button');
      button.className = 'model-card';
      button.dataset.modelId = model.id;
      button.setAttribute('aria-label', `${copy.title}, ${copy.subtitle}`);
      button.innerHTML = `<span class="model-symbol" aria-hidden="true"><svg viewBox="0 0 24 24">${glyphs[index % glyphs.length]}</svg></span><span class="card-text"><strong></strong><small></small></span><span class="card-number">${String(index + 1).padStart(2, '0')}</span>`;
      button.querySelector('strong').textContent = copy.title;
      button.querySelector('small').textContent = `${t(model.category)} · g = ${model.genus}${model.vertices ? ` · ${t('vertexCount', { count: model.vertices })}` : ''}`;
      button.addEventListener('click', () => { selectModel(model); setLibraryOpen(false); });
      $('model-list').append(button);
    }
    updateSelection();
  }
  function updateSelection() {
    $$('[data-model-id]').forEach(button => {
      const active = button.dataset.modelId === (state.pending?.id || state.selected?.id);
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current');
    });
  }
  function navigateModel(delta) {
    const items = renderer.xr.isPresenting ? MODELS : filteredModels();
    if (!items.length) return;
    const index = items.findIndex(model => model.id === (state.pending?.id || state.selected?.id));
    const nextIndex = index < 0 ? (delta > 0 ? 0 : items.length - 1) : (index + delta + items.length) % items.length;
    selectModel(items[nextIndex]);
  }
  function updateModelText() {
    const model = state.selected;
    if (model && currentModel) {
      const copy = localized(model);
      const index = MODELS.indexOf(model);
      $('model-title').textContent = copy.title;
      $('model-subtitle').textContent = copy.subtitle;
      $('model-index').textContent = index < 0 ? t('localFile') : `${String(index + 1).padStart(2, '0')} / ${MODELS.length}`;
      $('model-note').textContent = copy.note;
      $('mesh-stats').textContent = t('meshStats', {
        triangles: currentModel.triangles.toLocaleString(language), meshes: currentModel.meshes.toLocaleString(language),
      });
    }
    if (state.pending) $('loading-text').textContent = t('loadingModel', { title: localized(state.pending).title });
    xr?.setModelLabel(state.loading ? t('loading') : errorMessage ? t('xrLoadFailed') : model ? localized(model).title : 'Polyhedra');
  }
  function updateVRLabels() {
    $('vr-status').textContent = t(!window.isSecureContext ? 'vrHttpsStatus' : vrSupported ? 'vrReady' : 'vrUnavailableStatus');
    $('enter-vr').querySelector('span').textContent = t(renderer.xr.isPresenting ? 'vrActive' : !window.isSecureContext ? 'vrHttps' : vrSupported ? 'enterVR' : 'vrUnavailable');
    $('enter-vr').title = t(vrSupported ? 'vrReadyHelp' : 'vrUnavailableHelp');
  }
  function updateFullscreenLabel() {
    const label = t(document.fullscreenElement ? 'exitFullscreen' : 'fullscreen');
    $('fullscreen-button').setAttribute('aria-label', label);
    $('fullscreen-button').title = label;
  }
  refreshLanguage = () => {
    const scrollTop = $('model-list').scrollTop;
    renderLibrary();
    $('model-list').scrollTop = scrollTop;
    updateModelText();
    updateVRLabels();
    updateFullscreenLabel();
    $('library-toggle').setAttribute('aria-label', t($('library').classList.contains('is-open') ? 'closeLibrary' : 'openLibrary'));
    xr?.setLanguage(language);
  };
  function updateVRButton() {
    $('enter-vr').disabled = !vrSupported || !currentModel || sessionPending;
  }
  async function selectModel(model) {
    const token = ++requestId;
    activeLoadController?.abort();
    activeLoadController = new AbortController();
    state.pending = model;
    state.loading = true;
    errorMessage = null;
    retryModel = model;
    updateSelection();
    $('loading').hidden = false;
    $('loading').classList.remove('error');
    $('loading').querySelector('.spinner').hidden = false;
    $('loading-text').textContent = t('loadingModel', { title: localized(model).title });
    $('retry-button').hidden = true;
    xr?.setModelLabel(t('loading'));
    let result;
    try {
      result = await loadModel(model.file, { signal: activeLoadController.signal });
      if (token !== requestId) { result.dispose(); return; }
      xr?.release();
      currentModel?.dispose();
      currentModel = result;
      modelRoot.add(result.object);
      state.selected = model;
      state.pending = null;
      state.loading = false;
      appearance();
      resetView({ announce: false });
      const index = MODELS.indexOf(model);
      updateModelText();
      $('loading').hidden = true;
      $('share-button').disabled = index < 0;
      const url = new URL(location.href);
      url.hash = index < 0 ? '' : `model=${model.id}`;
      history.replaceState(null, '', url);
      updateSelection();
      updateVRButton();
    } catch (error) {
      if (token !== requestId) return;
      console.error('Model load failed:', error);
      state.pending = null;
      state.loading = false;
      showError(() => t('loadFailed', { reason: t(MESSAGES[`error.${error.code}`] ? `error.${error.code}` : 'error.generic', error.params) }), !model.local);
      xr?.setModelLabel(t('xrLoadFailed'));
      updateSelection();
    } finally {
      if (model.local) URL.revokeObjectURL(model.file);
    }
  }

  xr = new XRControls({ renderer, scene, camera, controls, modelRoot,
    onPrevious: () => navigateModel(-1), onNext: () => navigateModel(1),
    onReset: () => resetView(), onToggleRotation: () => setRotation(!state.rotate),
    onCycleMode: () => {
      const modes = ['surface', 'wireframe', 'xray'];
      state.mode = modes[(modes.indexOf(state.mode) + 1) % modes.length];
      appearance();
    },
    onToggleEdges: toggleEdges, onScaleChange: updateScale,
    onSessionChange(active) {
      document.body.classList.toggle('xr-active', active);
      if (active) {
        placeInVR();
      } else {
        if (desktopView) {
          camera.position.copy(desktopView.position);
          camera.quaternion.copy(desktopView.quaternion);
          camera.fov = desktopView.fov;
          camera.zoom = desktopView.zoom;
          controls.target.copy(desktopView.target);
          modelRoot.position.copy(desktopView.modelPosition);
          modelRoot.quaternion.copy(desktopView.modelQuaternion);
          modelRoot.scale.copy(desktopView.scale);
          updateScale(modelRoot.scale.x);
          controls.update();
        }
        floor.position.y = -0.015;
        grid.position.y = 0;
        setRotation(false);
        resize();
        updateVRLabels();
        updateVRButton();
      }
    },
  });

  function resize() {
    if (renderer.xr.isPresenting) return;
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    if (!width || !height) return;
    if (currentModel) {
      // Preserve the framing when rotating a phone or resizing a narrow window.
      const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      const oldHalfFov = Math.atan(tangent * Math.min(camera.aspect, 1));
      const newHalfFov = Math.atan(tangent * Math.min(width / height, 1));
      camera.position.sub(controls.target).multiplyScalar(Math.sin(oldHalfFov) / Math.sin(newHalfFov)).add(controls.target);
    }
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }
  xr.setLanguage(language);
  new ResizeObserver(resize).observe(viewport);
  resize();
  resetView({ announce: false });
  appearance();
  renderLibrary();

  function setLibraryOpen(open) {
    const wasOpen = $('library').classList.contains('is-open');
    $('library').classList.toggle('is-open', open);
    $('library').inert = window.matchMedia('(max-width: 850px)').matches && !open;
    $('library-toggle').setAttribute('aria-expanded', String(open));
    $('library-toggle').setAttribute('aria-label', t(open ? 'closeLibrary' : 'openLibrary'));
    $('library-backdrop').hidden = !open;
    if (open) $('model-search').focus();
    else if (wasOpen) viewport.focus({ preventScroll: true });
  }
  const narrowLayout = window.matchMedia('(max-width: 850px)');
  narrowLayout.addEventListener('change', () => setLibraryOpen(false));
  setLibraryOpen(false);
  $('library-toggle').addEventListener('click', () => setLibraryOpen(!$('library').classList.contains('is-open')));
  $('library-backdrop').addEventListener('click', () => setLibraryOpen(false));
  document.addEventListener('keydown', event => { if (event.key === 'Escape') setLibraryOpen(false); });
  $('model-search').addEventListener('input', event => { state.query = event.target.value; renderLibrary(); });
  $$('[data-filter]').forEach(button => button.addEventListener('click', () => {
    state.filter = button.dataset.filter;
    $$('[data-filter]').forEach(item => pressed(item, item === button));
    renderLibrary();
  }));
  $$('[data-mode]').forEach(button => button.addEventListener('click', () => { state.mode = button.dataset.mode; appearance(); }));
  $$('[data-color]').forEach(button => button.addEventListener('click', () => { state.color = button.dataset.color; appearance(); }));
  $$('[data-view]').forEach(button => button.addEventListener('click', () => { setRotation(false); fitView(button.dataset.view); }));
  $('edges-button').addEventListener('click', toggleEdges);
  $('grid-button').addEventListener('click', () => { state.grid = !state.grid; appearance(); });
  $('rotate-button').addEventListener('click', () => setRotation(!state.rotate));
  $('reset-button').addEventListener('click', () => resetView());
  $('model-scale').addEventListener('input', event => {
    xr.release();
    const scale = Number(event.target.value);
    modelRoot.scale.setScalar(scale);
    updateScale(scale);
  });
  $('retry-button').addEventListener('click', () => { if (retryModel && !retryModel.local) selectModel(retryModel); });
  $('help-button').addEventListener('click', () => $('help-dialog').showModal());
  $('close-help').addEventListener('click', () => $('help-dialog').close());
  $('help-dialog').addEventListener('click', event => { if (event.target === $('help-dialog')) {
    const rect = $('help-dialog').getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) $('help-dialog').close();
  } });
  viewport.addEventListener('pointerdown', () => viewport.focus({ preventScroll: true }));
  viewport.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault(); navigateModel(event.key === 'ArrowRight' ? 1 : -1);
    } else if (event.key.toLowerCase() === 'r') { event.preventDefault(); resetView(); }
    else if (event.code === 'Space') { event.preventDefault(); if (!event.repeat) setRotation(!state.rotate); }
  });
  $('fullscreen-button').hidden = !document.fullscreenEnabled;
  $('fullscreen-button').addEventListener('click', async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await $('stage').requestFullscreen(); }
    catch { toast(t('fullscreenFailed')); }
  });
  document.addEventListener('fullscreenchange', updateFullscreenLabel);
  $('share-button').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); toast(t('linkCopied')); }
    catch { toast(t('copyFallback')); }
  });
  async function openFile(file) {
    if (!file) return;
    if (!/\.glb$/i.test(file.name)) { toast(t('chooseGLB')); return; }
    if (file.size > 50 * 1024 * 1024) { toast(t('fileTooLarge')); return; }
    setLibraryOpen(false);
    await selectModel({ id: 'local', title: file.name.replace(/\.glb$/i, ''), local: true, file: URL.createObjectURL(file) });
  }
  $('open-file').addEventListener('click', () => $('file-input').click());
  $('file-input').addEventListener('change', event => { openFile(event.target.files[0]); event.target.value = ''; });
  let dragDepth = 0;
  window.addEventListener('dragenter', event => {
    if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); dragDepth++; $('drop-overlay').hidden = false; }
  });
  window.addEventListener('dragover', event => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); });
  window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('drop-overlay').hidden = true; });
  window.addEventListener('drop', event => {
    if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); dragDepth = 0; $('drop-overlay').hidden = true; openFile(event.dataTransfer.files[0]); }
  });
  window.addEventListener('hashchange', () => {
    const id = new URLSearchParams(location.hash.slice(1)).get('model');
    const model = MODELS.find(item => item.id === id);
    if (model && model.id !== (state.pending?.id || state.selected?.id)) selectModel(model);
  });

  async function checkVR() {
    vrSupported = false;
    if (window.isSecureContext) {
      try { vrSupported = Boolean(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { /* Unsupported or blocked by policy. */ }
    }
    updateVRLabels();
    updateVRButton();
  }
  $('enter-vr').addEventListener('click', async () => {
    if (sessionPending || renderer.xr.isPresenting) return;
    sessionPending = true;
    updateVRButton();
    let session;
    desktopView = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), target: controls.target.clone(),
      fov: camera.fov, zoom: camera.zoom,
      modelPosition: modelRoot.position.clone(), modelQuaternion: modelRoot.quaternion.clone(), scale: modelRoot.scale.clone() };
    try {
      session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
      let referenceType = 'local-floor';
      try { await session.requestReferenceSpace('local-floor'); } catch { referenceType = 'local'; }
      renderer.xr.setReferenceSpaceType(referenceType);
      // A desktop orbit offset must not be added to the tracked head position.
      camera.position.set(0, 0, 0);
      camera.quaternion.identity();
      if (referenceType === 'local') { floor.position.y = -1.6; grid.position.y = -1.585; }
      setRotation(false);
      await renderer.xr.setSession(session);
      updateVRLabels();
    } catch (error) {
      console.error('VR session failed:', error);
      if (session) { try { await session.end(); } catch { /* Already ended. */ } }
      camera.position.copy(desktopView.position);
      camera.quaternion.copy(desktopView.quaternion);
      camera.fov = desktopView.fov;
      camera.zoom = desktopView.zoom;
      camera.updateProjectionMatrix();
      controls.target.copy(desktopView.target);
      controls.enabled = true;
      controls.update();
      floor.position.y = -0.015;
      grid.position.y = 0;
      toast(t('vrFailed'));
    } finally { sessionPending = false; updateVRButton(); }
  });
  navigator.xr?.addEventListener('devicechange', checkVR);
  checkVR();

  let lastTime = 0;
  renderer.setAnimationLoop(time => {
    const delta = Math.min((time - lastTime) / 1000 || 0, 0.05);
    lastTime = time;
    xr.update(delta);
    if (state.rotate && !xr.isHolding && !state.loading) modelRoot.rotation.y += delta * 0.25;
    if (!renderer.xr.isPresenting) controls.update();
    renderer.render(scene, camera);
  });
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    showError(() => t('contextLost'));
  });
  const initialId = new URLSearchParams(location.hash.slice(1)).get('model');
  await selectModel(MODELS.find(model => model.id === initialId) || MODELS[0]);
}
main().catch(error => {
  console.error('Viewer could not start:', error);
  startupFailed = true;
  showError(() => t('startupFailed'));
  $('enter-vr').querySelector('span').textContent = t('vrDisabled');
  $('vr-status').textContent = t('graphicsFailed');
});
