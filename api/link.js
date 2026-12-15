// Farha · /api/link — liens courts d'invitation : www.invitation-digitale.tn/mariage-souhir-et-skander
// Le contenu de l'invitation (le long code « #i=… » créé par le site) est gardé côté serveur sous un nom lisible.
//   POST { i: "<code>", kind: "Mariage", names: ["Souhir", "Skander"] }  → { slug, url }
//   GET  /api/link?s=mariage-souhir-et-skander                          → { i: "<code>" }
// Stockage : bucket privé « invitation-links » de Supabase Storage (créé automatiquement), un fichier JSON par lien.
// Variables d'environnement (comme /api/orders) : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

const BUCKET = 'invitation-links';
const SITE = 'https://www.invitation-digitale.tn/';
const MAX_PER_IP_10_MIN = 20;

const { allowMethods, sameOrigin, isPreviewOrigin, previewCors, readJson, queryParam, rateLimit } = require('./_lib/http');
const supabase = require('./_lib/supabase');

const limit = rateLimit(MAX_PER_IP_10_MIN);
// Préfixe du lien selon la collection (les mêmes préfixes sont reconnus par vercel.json et par le site).
const KIND = { 'Mariage': 'mariage', '7enna': 'henna', 'Wteya': 'wteya', '7amem': 'hammam', 'Fiançailles': 'fiancailles', 'Anniversaire': 'anniversaire',
  'Baby shower': 'baby-shower', 'Bridal party': 'bridal-party', 'Tahara': 'tahara', 'Diplôme': 'soutenance', 'Naissance': 'naissance' };
const SLUG_RE = /^(mariage|henna|wteya|hammam|fiancailles|anniversaire|baby-shower|bridal-party|tahara|soutenance|naissance|fete)-[a-z0-9-]{1,80}$/;

function slugify(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '');
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const cfg = supabase.config();
  if (!cfg.ok && req.method !== 'OPTIONS') return res.status(503).json({ error: 'Service non configuré' });
  const { base, key } = cfg;
  const headers = supabase.headers;

  if (req.method === 'GET') {
    const s = queryParam(req, 's');
    if (!SLUG_RE.test(s)) return res.status(404).json({ error: 'Lien introuvable' });
    try {
      const r = await supabase.readObject(cfg, BUCKET, s + '.json');
      if (!r.ok) return res.status(404).json({ error: 'Lien introuvable' });
      const j = JSON.parse(await r.text());
      if (!j || typeof j.i !== 'string' || !/^[A-Za-z0-9_-]{10,12000}$/.test(j.i)) return res.status(404).json({ error: 'Lien introuvable' });
      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.status(200).json({ i: j.i });
    } catch (e) { console.error('link: lecture', e.message); return res.status(502).json({ error: 'Lecture impossible' }); }
  }

  // Depuis le site lui-même, ou depuis une preview Vercel du projet (qui n'a pas accès à la base) : en-têtes CORS.
  const preview = previewCors(req, res);
  if (req.method === 'OPTIONS') return res.status(preview ? 204 : 403).end();
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  if (!sameOrigin(req, res, { required: true, alsoAllow: isPreviewOrigin })) return;

  const body = readJson(req);
  const code = body && typeof body.i === 'string' ? body.i : '';
  if (!/^[A-Za-z0-9_-]{10,12000}$/.test(code)) return res.status(400).json({ error: 'Invitation invalide' });
  // le code doit être une invitation lisible (modèle + données)
  try { const o = JSON.parse(Buffer.from(code.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')); if (!o || typeof o.t !== 'string' || !o.d) throw 0; }
  catch (e) { return res.status(400).json({ error: 'Invitation invalide' }); }

  if (!limit.ok(req)) return res.status(429).json({ error: 'Trop de demandes, réessayez plus tard.' });
  limit.hit(req);

  const names = (Array.isArray(body.names) ? body.names : []).map(slugify).filter(Boolean);
  const uniq = names.filter((n, i) => names.indexOf(n) === i).slice(0, 2);
  const start = (KIND[body.kind] || 'fete') + '-' + (uniq.length ? uniq.join('-et-') : 'invitation');
  const file = JSON.stringify({ i: code, created: new Date().toISOString() });

  async function put(slug) {
    return fetch(base + '/storage/v1/object/' + BUCKET + '/' + slug + '.json', {
      method: 'POST', headers: headers(key, { 'Content-Type': 'application/json', 'x-upsert': 'false' }), body: file
    });
  }
  try {
    let created = false;
    // noms déjà pris (une seule requête) : on vise directement le premier numéro libre
    let taken = new Set();
    try {
      const lr = await fetch(base + '/storage/v1/object/list/' + BUCKET, { method: 'POST', headers: headers(key, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ prefix: '', search: start, limit: 1000 }) });
      if (lr.ok) (await lr.json()).forEach(o => { if (o && o.name) taken.add(String(o.name).replace(/\.json$/, '')); });
    } catch (e) {}
    const free = [];
    if (!taken.has(start)) free.push(start);
    for (let k = 2; free.length < 3 && k < 200; k++) if (!taken.has(start + '-' + k)) free.push(start + '-' + k);
    for (let n = 1; n <= 6; n++) {
      // premier nom libre, puis secours : suffixe aléatoire
      const slug = free[n - 1] || start + '-' + require('crypto').randomBytes(3).toString('hex');
      let r = await put(slug);
      if (!r.ok) {
        const t = await r.text();
        if (!created && /bucket/i.test(t) && /not.?found/i.test(t)) {
          await fetch(base + '/storage/v1/bucket', { method: 'POST', headers: headers(key, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false, file_size_limit: 64 * 1024 }) });
          created = true; r = await put(slug);
          if (r.ok) return res.status(200).json({ slug, url: SITE + slug });
          const t2 = await r.text(); if (!/exist|duplicate|409/i.test(t2 + r.status)) throw new Error(r.status + ' ' + t2.slice(0, 160));
          continue;
        }
        if (/exist|duplicate/i.test(t) || r.status === 409) continue; // nom déjà pris
        throw new Error(r.status + ' ' + t.slice(0, 160));
      }
      return res.status(200).json({ slug, url: SITE + slug });
    }
    return res.status(409).json({ error: 'Aucun nom libre' });
  } catch (e) {
    console.error('link:', e.message);
    return res.status(502).json({ error: 'Lien court impossible' });
  }
};
