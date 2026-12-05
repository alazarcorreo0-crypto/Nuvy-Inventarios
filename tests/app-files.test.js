import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(file) {
  return readFileSync(join(ROOT, file), 'utf8');
}

test('las reglas de Firestore permiten guardar conteos en la ruta de la familia', () => {
  const rules = read('firestore.rules');
  const match = rules.match(/data\.kind in \[([^\]]+)\]/);
  assert.ok(match, 'firestore.rules debe tener la lista de kinds permitidos.');
  const allowed = match[1]
    .split(',')
    .map((kind) => kind.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
  assert.ok(allowed.includes('count'), 'las reglas deben permitir el kind "count".');
  assert.ok(rules.includes("match /families/{familyCode}/records/{recordId}"));
});

test('todos los archivos que guarda el service worker existen', () => {
  const source = read('sw.js');
  const block = source.match(/const APP_SHELL = \[([\s\S]*?)\];/);
  assert.ok(block, 'sw.js debe tener la lista APP_SHELL.');
  const files = [...block[1].matchAll(/'(\.\/[^']*)'/g)].map(([, path]) => path);
  assert.ok(files.length > 10);
  for (const file of files) {
    const relative = file.replace(/^\.\//, '');
    const target = relative === '' ? 'index.html' : relative;
    assert.ok(existsSync(join(ROOT, target)), `Falta ${file}, que sw.js intenta guardar.`);
  }
});

test('el manifest apunta a íconos que existen y a una app instalable', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  for (const entry of manifest.icons) {
    assert.ok(existsSync(join(ROOT, entry.src.replace(/^\.\//, ''))), `Falta ${entry.src}`);
  }
});

test('index.html carga los archivos de la app con rutas relativas', () => {
  const html = read('index.html');
  assert.ok(html.includes('href="./manifest.json"'));
  assert.ok(html.includes('href="./css/styles.css"'));
  assert.ok(html.includes('src="./js/app.js"'));
});
