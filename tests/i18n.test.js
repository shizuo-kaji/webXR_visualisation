import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { MESSAGES, LANGUAGE_KEY, normalizeLanguage, restoreLanguage, storeLanguage, translate, localizeModel } from '../src/i18n.js';
import { MODELS } from '../src/catalog.js';
import { validateGLB } from '../src/model.js';

test('English is the default and saved Japanese survives reloads', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  assert.equal(restoreLanguage(storage), 'en');
  storeLanguage('ja', storage);
  assert.equal(restoreLanguage(storage), 'ja');
  storeLanguage('en', storage);
  assert.equal(restoreLanguage(storage), 'en');
  values.set(LANGUAGE_KEY, 'invalid');
  assert.equal(restoreLanguage(storage), 'en');
  assert.equal(normalizeLanguage('fr'), 'en');
  const unavailable = { getItem() { throw new Error('Blocked'); }, setItem() { throw new Error('Blocked'); } };
  assert.equal(restoreLanguage(unavailable), 'en');
  assert.doesNotThrow(() => storeLanguage('ja', unavailable));
});

test('every static UI translation exists in both languages with matching placeholders', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<html lang="en">/);
  for (const [, key] of html.matchAll(/data-i18n(?:-(?:aria-label|title|placeholder|content))?="([^"]+)"/g)) {
    assert.ok(MESSAGES[key], key);
  }
  for (const [key, value] of Object.entries(MESSAGES)) {
    assert.ok(value.en && value.ja, key);
    const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
    assert.deepEqual(placeholders(value.en), placeholders(value.ja), key);
  }
});

test('model localization preserves identity and supports local filenames verbatim', () => {
  for (const model of MODELS) {
    const en = localizeModel(model, 'en');
    const ja = localizeModel(model, 'ja');
    assert.equal(en.id, ja.id);
    assert.equal(en.file, ja.file);
    assert.ok(ja.title && ja.subtitle && ja.note);
    assert.doesNotMatch(en.title + en.subtitle + en.note, /[\u3040-\u30ff\u4e00-\u9fff]/);
    assert.equal(localizeModel(model, 'en').title, model.title);
  }
  const local = { local: true, id: 'local', title: '私の model <1>' };
  assert.equal(localizeModel(local, 'en').title, local.title);
  assert.equal(localizeModel(local, 'ja').title, local.title);
  assert.notEqual(localizeModel(local, 'en').note, localizeModel(local, 'ja').note);
});

test('a stored model failure can be translated after switching languages', () => {
  let failure;
  try { validateGLB(new ArrayBuffer(8)); } catch (error) { failure = error; }
  assert.equal(failure.code, 'format');
  assert.match(translate('en', `error.${failure.code}`), /Choose a GLB/);
  assert.match(translate('ja', `error.${failure.code}`), /選んで/);
  assert.equal(translate('en', 'loadingModel', { title: '<My model>' }), 'Loading <My model>…');
  assert.equal(translate('ja', 'error.http', { status: 404 }), 'モデルを取得できませんでした（HTTP 404）。');
});
