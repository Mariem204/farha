// Farha · /api/reviews — avis clients publiés (page « Vos avis »).
// Seuls les avis « Publiés » dans le back-office sont renvoyés, sans e-mail : prénom + initiale du nom.
// Variables d'environnement (comme /api/feedback) : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

const { allowMethods } = require('./_lib/http');
const supabase = require('./_lib/supabase');

function shortName(n) {
  // « Karim & Lina » (formulaire d'avis : prénoms des mariés) : affiché tel quel
  if (/&/.test(String(n))) return String(n).split('&').map(x => x.trim().split(/\s+/)[0]).filter(Boolean).map(x => x.charAt(0).toUpperCase() + x.slice(1)).join(' & ');
  const p = String(n || '').trim().split(/\s+/).filter(Boolean);
  if (!p.length) return 'Client Farha';
  return p[0].charAt(0).toUpperCase() + p[0].slice(1) + (p[1] ? ' ' + p[1].charAt(0).toUpperCase() + '.' : '');
}

module.exports = async function handler(req, res) {
  if (!allowMethods(req, res, ['GET'])) return;
  const cfg = supabase.config();
  if (!cfg.ok) return res.status(503).json({ error: 'Service non configuré' });
  try {
    const r = await fetch(cfg.base + '/rest/v1/feedbacks?select=author_name,rating,tags,message,created_at,template:templates(name)&status=eq.published&order=created_at.desc&limit=60', { headers: supabase.headers(cfg.key) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const rows = await r.json();
    const reviews = rows.map(f => ({ name: shortName(f.author_name), rating: Math.max(1, Math.min(5, f.rating | 0)), tags: (f.tags || []).slice(0, 4),
      message: String(f.message || '').slice(0, 600), date: f.created_at, model: f.template && f.template.name || '' }));
    const avg = reviews.length ? Math.round(reviews.reduce((s, x) => s + x.rating, 0) / reviews.length * 10) / 10 : 0;
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=60');
    return res.status(200).json({ count: reviews.length, average: avg, reviews });
  } catch (e) {
    console.error('reviews:', e.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'Avis indisponibles pour le moment' });
  }
};
