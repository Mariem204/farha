// index.html doit appeler chaque fichier de assets/ avec l'empreinte de son contenu actuel
// (sinon les visiteurs garderaient l'ancienne version en cache). Corriger : python3 scripts/assets.py
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const refs = [...html.matchAll(/["']\/(assets\/[A-Za-z0-9_./-]+\.(?:css|js))\?v=([0-9a-f]*)["']/g)];

test('index.html appelle des fichiers de assets/', () => {
  assert.ok(refs.length > 0);
});

test('chaque empreinte ?v= correspond au fichier', () => {
  for (const [, rel, v] of refs) {
    const want = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex').slice(0, 10);
    assert.strictEqual(v, want, rel + ' : lancer python3 scripts/assets.py');
  }
});

test('chaque fichier de assets/ est utilisé par index.html', () => {
  const used = new Set(refs.map(r => r[1]));
  const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })
    .flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
  for (const f of walk('assets')) assert.ok(used.has(f), f + ' n’est appelé nulle part');
});
