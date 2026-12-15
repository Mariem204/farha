// Farha · /api/order-delete — suppression définitive d'une commande depuis le back-office.
// Réservé aux administrateurs : le jeton de la session du back-office est vérifié auprès de Supabase
// (utilisateur connecté + fonction is_admin()), puis la commande et ce qui en dépend sont supprimés avec la clé serveur.
// Variables d'environnement (comme /api/orders) : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

const { allowMethods, sameOrigin, readJson } = require('./_lib/http');
const supabase = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethods(req, res, ['POST'])) return;
  if (!sameOrigin(req, res, { required: true })) return;

  const cfg = supabase.config();
  if (!cfg.ok) return res.status(503).json({ error: 'Service non configuré' });
  const cred = supabase.adminCredentials(req);
  if (!cred) return res.status(401).json({ error: 'Connexion requise' });

  const body = readJson(req);
  const id = body && String(body.id || '');
  if (!/^[0-9a-f-]{8,40}$/i.test(id)) return res.status(400).json({ error: 'Commande invalide' });

  const { base, key } = cfg;
  const svc = (extra) => supabase.jsonHeaders(key, extra);
  try {
    // 1. la personne est connectée et administratrice
    const denied = await supabase.checkAdmin(cfg, cred);
    if (denied) return res.status(denied.status).json({ error: denied.error });

    // 2. suppression : réponses des invités et invitation liées, articles, puis la commande
    const enc = encodeURIComponent(id);
    const r0 = await fetch(base + '/rest/v1/invitations?select=slug&order_id=eq.' + enc, { headers: svc() });
    const invs = r0.ok ? await r0.json() : [];
    for (const i of invs) {
      await fetch(base + '/rest/v1/rsvps?invitation_slug=eq.' + encodeURIComponent(i.slug), { method: 'DELETE', headers: svc() });
    }
    await fetch(base + '/rest/v1/invitations?order_id=eq.' + enc, { method: 'DELETE', headers: svc() });
    await fetch(base + '/rest/v1/order_items?order_id=eq.' + enc, { method: 'DELETE', headers: svc() });
    const d = await fetch(base + '/rest/v1/orders?id=eq.' + enc, { method: 'DELETE', headers: svc({ Prefer: 'return=representation' }) });
    const t = await d.text();
    if (!d.ok) {
      console.error('order-delete:', d.status, t.slice(0, 200));
      return res.status(502).json({ error: 'Suppression impossible : ' + (JSON.parse(t || '{}').message || d.status) });
    }
    const rows = t ? JSON.parse(t) : [];
    if (!rows.length) return res.status(404).json({ error: 'Commande introuvable' });
    return res.status(200).json({ ok: true, reference: rows[0].reference });
  } catch (e) {
    console.error('order-delete:', e.message);
    return res.status(502).json({ error: 'Suppression impossible pour le moment' });
  }
};
