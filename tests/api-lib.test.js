// Tests des outils partagés des fonctions /api.  Lancer : node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { clean, esc, EMAIL_RE } = require('../api/_lib/text');
const http = require('../api/_lib/http');
const supabase = require('../api/_lib/supabase');

function fakeRes() {
  return { code: 200, h: {}, body: undefined, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
}

test('clean : caractères de contrôle, espaces, longueur', () => {
  assert.strictEqual(clean('  a\u0001b  ', 10), 'a b');
  assert.strictEqual(clean('abcdef', 3), 'abc');
  assert.strictEqual(clean(null, 5), '');
  assert.strictEqual(clean('a\nb\tc', 10), 'a b c');
  assert.strictEqual(clean('a\nb\tc', 10, { keep: 'newlines' }), 'a\nb c');
  assert.strictEqual(clean('a\nb\tc', 10, { keep: 'tabsNewlines' }), 'a\nb\tc');
  assert.strictEqual(clean('   ', 10, { nullable: true }), null);
  assert.strictEqual(clean(undefined, 10, { nullable: true }), null);
});

test('esc : HTML échappé, null vide', () => {
  assert.strictEqual(esc('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.strictEqual(esc(null), '');
});

test('EMAIL_RE', () => {
  assert.ok(EMAIL_RE.test('a@b.tn'));
  assert.ok(!EMAIL_RE.test('a@b'));
  assert.ok(!EMAIL_RE.test('a b@c.tn'));
});

test('allowMethods : 405 + Allow', () => {
  const res = fakeRes();
  assert.strictEqual(http.allowMethods({ method: 'GET' }, res, ['POST']), false);
  assert.strictEqual(res.code, 405);
  assert.strictEqual(res.h.Allow, 'POST');
  assert.strictEqual(http.allowMethods({ method: 'POST' }, fakeRes(), ['GET', 'POST']), true);
});

test('sameOrigin : même domaine, origine absente, previews', () => {
  const req = origin => ({ headers: { host: 'www.invitation-digitale.tn', origin } });
  assert.ok(http.sameOrigin(req('https://www.invitation-digitale.tn'), fakeRes()));
  assert.ok(http.sameOrigin(req(undefined), fakeRes()));
  const r1 = fakeRes(); assert.ok(!http.sameOrigin(req(undefined), r1, { required: true })); assert.strictEqual(r1.code, 403);
  const r2 = fakeRes(); assert.ok(!http.sameOrigin(req('https://evil.com'), r2)); assert.strictEqual(r2.code, 403);
  assert.ok(!http.sameOrigin(req('pas une url'), fakeRes()));
  assert.ok(http.sameOrigin(req('https://farha-bay.vercel.app'), fakeRes(), { alsoAllow: http.isPreviewOrigin }));
});

test('readJson', () => {
  assert.deepStrictEqual(http.readJson({ body: '{"a":1}' }), { a: 1 });
  assert.strictEqual(http.readJson({ body: '{oops' }), null);
  assert.deepStrictEqual(http.readJson({ body: { a: 2 } }), { a: 2 });
});

test('rateLimit : par IP, sur la fenêtre', () => {
  const limit = http.rateLimit(2);
  const req = ip => ({ headers: { 'x-forwarded-for': ip + ', 10.0.0.1' } });
  assert.ok(limit.ok(req('1.1.1.1'))); limit.hit(req('1.1.1.1'));
  assert.ok(limit.ok(req('1.1.1.1'))); limit.hit(req('1.1.1.1'));
  assert.ok(!limit.ok(req('1.1.1.1')));
  assert.ok(limit.ok(req('2.2.2.2')));
});

test('supabase.config : URL tolérante, variables manquantes', () => {
  const save = { u: process.env.SUPABASE_URL, k: process.env.SUPABASE_SERVICE_ROLE_KEY };
  process.env.SUPABASE_URL = ' https://abc.supabase.co/rest/v1/ '; process.env.SUPABASE_SERVICE_ROLE_KEY = ' sb_secret_x ';
  assert.deepStrictEqual(supabase.config(), { base: 'https://abc.supabase.co', key: 'sb_secret_x', ok: true, missing: [] });
  process.env.SUPABASE_URL = 'http://evil.com'; delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert.deepStrictEqual(supabase.config().missing, ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']);
  if (save.u === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = save.u;
  if (save.k !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = save.k;
});

test('supabase.headers : clé JWT aussi en Authorization', () => {
  assert.deepStrictEqual(supabase.headers('sb_secret_x'), { apikey: 'sb_secret_x' });
  assert.deepStrictEqual(supabase.headers('eyJabc', { a: 1 }), { apikey: 'eyJabc', a: 1, Authorization: 'Bearer eyJabc' });
  assert.strictEqual(supabase.jsonHeaders('k')['Content-Type'], 'application/json');
});

test('adminCredentials : jeton et clé anon requis', () => {
  assert.strictEqual(supabase.adminCredentials({ headers: {} }), null);
  const c = supabase.adminCredentials({ headers: { authorization: 'Bearer ' + 'a'.repeat(30), 'x-farha-anon': 'b'.repeat(30) } });
  assert.deepStrictEqual(c, { token: 'a'.repeat(30), anon: 'b'.repeat(30) });
});

test('chaque fonction /api se charge', () => {
  const fs = require('fs'), path = require('path');
  const dir = path.join(__dirname, '..', 'api');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) assert.strictEqual(typeof require(path.join(dir, f)), 'function', f);
});
