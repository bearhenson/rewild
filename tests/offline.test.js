import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const file = path => new URL('../public/' + path, import.meta.url);
const list = name => fs.readFileSync(file('sw.js'), 'utf8').match(new RegExp(`const ${name} = \\[(.*)\\]`))[1].match(/[^', ]+/g);

test('an update needs only a small download, and it holds every code file', () => {
  const core = list('CORE');
  for (const path of [...core, ...list('MEDIA')]) assert.ok(fs.existsSync(file(path)), path);
  for (const name of fs.readdirSync(file('.'))) if (/\.(js|css|html)$/.test(name) && name !== 'sw.js') assert.ok(core.includes('./' + name), name);
  // Home Screen icon: the page and the manifest must both point at real files.
  const icons = [...fs.readFileSync(file('index.html'), 'utf8').matchAll(/rel="(?:apple-touch-)?icon"[^>]*href="([^"]+)"/g)].map(match => match[1]);
  assert.equal(icons.length, 2);
  for (const path of [...icons, ...JSON.parse(fs.readFileSync(file('manifest.webmanifest'), 'utf8')).icons.map(icon => icon.src)]) assert.ok(fs.existsSync(file(path)), path);
  const size = core.reduce((sum, path) => sum + (path === './' ? 0 : fs.statSync(file(path)).size), 0);
  assert.ok(size < 600_000, `${size} bytes`);
});
