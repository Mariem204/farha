// Farha · outils HTTP partagés par les fonctions /api.

// Méthode attendue, sinon 405 avec l'en-tête Allow. Renvoie false si la réponse est déjà partie.
function allowMethods(req, res, methods) {
  if (methods.includes(req.method)) return true;
  res.setHeader('Allow', methods.join(', '));
  res.status(405).json({ error: 'Méthode non autorisée' });
  return false;
}

// Appel venu du site lui-même (même domaine). `required` : refuse aussi un appel sans en-tête Origin.
// `alsoAllow(origin)` : origines supplémentaires acceptées (previews Vercel). Renvoie false après un 403.
function sameOrigin(req, res, opts) {
  const o = opts || {};
  const origin = req.headers.origin;
  if (!origin) {
    if (!o.required) return true;
    res.status(403).json({ error: 'Origine refusée' });
    return false;
  }
  try {
    if (new URL(origin).host === req.headers.host || (o.alsoAllow && o.alsoAllow(origin))) return true;
  } catch (e) {}
  res.status(403).json({ error: 'Origine refusée' });
  return false;
}

// Previews Vercel du projet (elles n'ont pas accès à la base) : en-têtes CORS pour un POST.
const PREVIEW_RE = /^https:\/\/farha-[a-z0-9-]+-maryemayadi05-7793s-projects\.vercel\.app$/;
function isPreviewOrigin(origin) {
  return PREVIEW_RE.test(origin || '') || origin === 'https://farha-bay.vercel.app';
}
function previewCors(req, res) {
  const origin = req.headers.origin;
  const preview = isPreviewOrigin(origin);
  if (preview) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Vary', 'Origin');
  }
  return preview;
}

// Corps JSON de la requête (déjà décodé par Vercel ou en texte). null s'il est illisible.
function readJson(req) {
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  return body;
}

// Paramètre de l'adresse (?s=…, ?f=…).
function queryParam(req, name) {
  return String((req.query && req.query[name]) || new URL(req.url, 'https://x').searchParams.get(name) || '');
}

// Limite anti-abus par adresse IP, gardée en mémoire (par instance serveur), sur une fenêtre de 10 minutes.
//   const limit = rateLimit(5); if (!limit.ok(req)) … ; limit.hit(req) quand la demande est comptée.
function rateLimit(max, windowMs) {
  const span = windowMs || 10 * 60 * 1000, seen = new Map();
  const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'inconnu';
  const recent = (ip, now) => (seen.get(ip) || []).filter(t => now - t < span);
  return {
    ok(req) { return recent(ipOf(req), Date.now()).length < max; },
    hit(req) { const ip = ipOf(req), now = Date.now(), list = recent(ip, now); list.push(now); seen.set(ip, list); }
  };
}

module.exports = { allowMethods, sameOrigin, isPreviewOrigin, previewCors, readJson, queryParam, rateLimit };
