// Farha · /api/feedback — enregistre un avis client, publié automatiquement (désactivable dans le back-office).
// Mêmes variables d'environnement Vercel que /api/orders : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// L'admin peut le désactiver (« Masqué ») ou le réactiver depuis le back-office.

const { clean, EMAIL_RE } = require('./_lib/text');
const { allowMethods, sameOrigin, readJson } = require('./_lib/http');
const supabase = require('./_lib/supabase');

const MAX_PER_EMAIL_10_MIN = 3;
const TAGS_MAX = 10;
const MAX_BODY = 10000;

// Champs de l'avis : retours à la ligne et tabulations gardés, vide → null.
const text = (v, max) => clean(v, max, { keep: 'tabsNewlines', nullable: true });

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethods(req, res, ['POST'])) return;
  if (!sameOrigin(req, res)) return;

  const cfg = supabase.config();
  if (!cfg.ok) return res.status(503).json({ error: 'Service non configuré', manque: cfg.missing });

  const body = readJson(req);
  if (!body || typeof body !== 'object') return res.status(400).json({ error: 'Requête invalide' });
  if (JSON.stringify(body).length > MAX_BODY) return res.status(413).json({ error: 'Requête trop volumineuse' });

  const rating = parseInt(body.rating, 10);
  const name = text(body.name, 120);
  const email = text(body.email, 160);
  const message = text(body.message, 2000);
  const tags = (Array.isArray(body.tags) ? body.tags : []).map(t => text(t, 40)).filter(Boolean).slice(0, TAGS_MAX);
  if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'Note invalide' });
  if (!name || name.length < 2) return res.status(400).json({ error: 'Nom manquant' });
  if (email && !EMAIL_RE.test(email)) return res.status(400).json({ error: 'E-mail invalide' });

  try {
    if (email) {
      const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const recent = await supabase.rest(cfg, 'feedbacks?select=id&author_email=ilike.' +
        encodeURIComponent(email.replace(/[%_*,()]/g, '')) + '&created_at=gte.' + encodeURIComponent(since));
      if (recent.length >= MAX_PER_EMAIL_10_MIN) return res.status(429).json({ error: 'Trop d’envois, réessayez plus tard.' });
    }
    let templateId = null;
    const slug = text(body.template_slug, 40);
    if (slug && /^[a-zA-Z0-9-]{2,40}$/.test(slug)) {
      const rows = await supabase.rest(cfg, 'templates?select=id&slug=eq.' + encodeURIComponent(slug));
      templateId = rows[0] ? rows[0].id : null;
    }
    await supabase.rest(cfg, 'feedbacks', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      // publié tout de suite ; désactivable dans le back-office
      body: JSON.stringify({ author_name: name, author_email: email, rating, tags, message, template_id: templateId, status: 'published' })
    });
    return res.status(201).json({ ok: true });
  } catch (e) {
    console.error('feedback:', e.status || '', e.message);
    return res.status(500).json({ error: 'Enregistrement impossible pour le moment' });
  }
};
