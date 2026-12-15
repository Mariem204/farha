// Farha · accès à Supabase (REST + Storage) avec la clé serveur, partagé par les fonctions /api.
// Variables d'environnement Vercel : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (jamais dans le code).

const URL_RE = /^https:\/\/[a-z0-9-]+\.supabase\.co$/;

// Tolère les petites erreurs de saisie dans Vercel : espaces, « / » final, « /rest/v1 ».
// Renvoie { base, key, ok, missing } ; `missing` liste les variables absentes ou invalides.
function config() {
  const base = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const missing = [!URL_RE.test(base) && 'SUPABASE_URL', !key && 'SUPABASE_SERVICE_ROLE_KEY'].filter(Boolean);
  return { base, key, ok: !missing.length, missing };
}

// En-têtes avec la clé serveur. Ancienne clé JWT service_role (eyJ…) : aussi en Authorization.
function headers(key, extra) {
  const h = Object.assign({ apikey: key }, extra || {});
  if (/^eyJ/.test(key)) h.Authorization = 'Bearer ' + key;
  return h;
}
function jsonHeaders(key, extra) {
  return headers(key, Object.assign({ 'Content-Type': 'application/json' }, extra || {}));
}

// Requête REST (PostgREST). Lève une erreur { status, code } si la base refuse.
async function rest(cfg, path, opts) {
  const r = await fetch(cfg.base + '/rest/v1/' + path, Object.assign({}, opts, { headers: jsonHeaders(cfg.key, opts && opts.headers) }));
  const text = await r.text();
  const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw Object.assign(new Error((data && data.message) || 'Erreur base de données'), { status: r.status, code: data && data.code });
  return data;
}

// Fichier privé du stockage, lu avec la clé serveur.
function readObject(cfg, bucket, path) {
  return fetch(cfg.base + '/storage/v1/object/authenticated/' + bucket + '/' + path, { headers: headers(cfg.key) });
}

// Session du back-office : la personne est connectée ET administratrice (vérifié par Supabase avec SON jeton).
// Renvoie null si c'est bon, sinon { status, error } à renvoyer tel quel.
const TOKEN_RE = /^[A-Za-z0-9._-]{20,4000}$/;
function adminCredentials(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const anon = String(req.headers['x-farha-anon'] || '').trim();
  return TOKEN_RE.test(token) && TOKEN_RE.test(anon) ? { token, anon } : null;
}
async function checkAdmin(cfg, cred) {
  const auth = { apikey: cred.anon, Authorization: 'Bearer ' + cred.token };
  const u = await fetch(cfg.base + '/auth/v1/user', { headers: auth });
  if (!u.ok) return { status: 401, error: 'Session expirée, reconnectez-vous' };
  const a = await fetch(cfg.base + '/rest/v1/rpc/is_admin', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, auth), body: '{}' });
  if (!a.ok || (await a.json()) !== true) return { status: 403, error: 'Réservé aux administrateurs' };
  return null;
}

module.exports = { config, headers, jsonHeaders, rest, readObject, adminCredentials, checkAdmin };
