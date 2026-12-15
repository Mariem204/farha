// Farha · /api/order-custom — commandes personnalisées (invitations en lien externe, prix fixé par l'admin) depuis le back-office.
//   POST { action: 'create', event, name, email, phone, link, price } → { id, reference }
//   POST { action: 'price', id, price }                                → { ok }  (commandes « sur mesure » uniquement)
// Réservé aux administrateurs : même vérification que /api/order-delete (jeton du back-office + is_admin()).
// Variables d'environnement (comme /api/orders) : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

const { clean, EMAIL_RE } = require('./_lib/text');
const { allowMethods, sameOrigin, readJson } = require('./_lib/http');
const supabase = require('./_lib/supabase');

const priceOf = v => { const n = Math.round(Number(String(v).replace(',', '.')) * 1000) / 1000; return isFinite(n) && n >= 0 && n <= 100000 ? n : null; };

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethods(req, res, ['POST'])) return;
  if (!sameOrigin(req, res, { required: true })) return;

  const cfg = supabase.config();
  if (!cfg.ok) return res.status(503).json({ error: 'Service non configuré' });
  const cred = supabase.adminCredentials(req);
  if (!cred) return res.status(401).json({ error: 'Connexion requise' });

  const body = readJson(req) || {};
  const { base, key } = cfg;
  const svc = (extra) => supabase.jsonHeaders(key, extra);

  try {
    const denied = await supabase.checkAdmin(cfg, cred);
    if (denied) return res.status(denied.status).json({ error: denied.error });

    // rattrapage : anciennes commandes de modèle dont le total ne comptait pas la musique (+5 DT)
    if (body.action === 'fix-totals') {
      const r = await fetch(base + '/rest/v1/orders?select=id,total_dt,order_items(label,details)&kind=eq.template&limit=2000', { headers: svc() });
      if (!r.ok) return res.status(502).json({ error: 'Lecture impossible' });
      let fixed = 0;
      for (const o of await r.json()) {
        const items = o.order_items || [];
        if (items.some(i => /^Musique/.test(i.label || ''))) continue;
        const d = (items[0] && items[0].details) || {};
        const sup = Number(d.supplement_musique || 0), modele = Number(d.prix_modele);
        if (!(sup > 0) || !isFinite(modele) || Math.abs(Number(o.total_dt) - modele) > 0.001) continue;
        const enc = encodeURIComponent(o.id);
        const u = await fetch(base + '/rest/v1/orders?id=eq.' + enc, { method: 'PATCH', headers: svc(), body: JSON.stringify({ total_dt: modele + sup }) });
        if (!u.ok) continue;
        await fetch(base + '/rest/v1/order_items', { method: 'POST', headers: svc({ Prefer: 'return=minimal' }),
          body: JSON.stringify({ order_id: o.id, template_id: null, label: 'Musique d’ambiance', unit_price_dt: sup, quantity: 1, details: { music_type: d.music_type || 'oui' } }) });
        fixed++;
      }
      return res.status(200).json({ ok: true, fixed });
    }

    const price = priceOf(body.price);
    if (price === null) return res.status(400).json({ error: 'Prix invalide' });

    if (body.action === 'price') {
      const id = String(body.id || '');
      if (!/^[0-9a-f-]{8,40}$/i.test(id)) return res.status(400).json({ error: 'Commande invalide' });
      const enc = encodeURIComponent(id);
      const r = await fetch(base + '/rest/v1/orders?id=eq.' + enc + '&select=id,kind', { method: 'PATCH', headers: svc({ Prefer: 'return=representation' }), body: JSON.stringify({ total_dt: price }) });
      const rows = r.ok ? await r.json() : null;
      if (!r.ok) { console.error('order-custom: prix', r.status); return res.status(502).json({ error: 'Modification impossible' }); }
      if (!rows.length) return res.status(404).json({ error: 'Commande introuvable' });
      // commande de modèle : seul le total change ; si le nouveau prix enlève la musique, sa ligne est retirée
      if (rows[0].kind === 'template') {
        const mi = await fetch(base + '/rest/v1/order_items?select=id,unit_price_dt,label,details&order_id=eq.' + enc, { headers: svc() });
        const items = mi.ok ? await mi.json() : [];
        const mus = items.filter(i => /^Musique/.test(i.label || ''));
        const sum = items.reduce((t, i) => t + Number(i.unit_price_dt || 0), 0);
        const musSum = mus.reduce((t, i) => t + Number(i.unit_price_dt || 0), 0);
        if (mus.length && Math.abs(price - (sum - musSum)) < 0.001) {
          await fetch(base + '/rest/v1/order_items?order_id=eq.' + enc + '&label=like.Musique*', { method: 'DELETE', headers: svc() });
          // musique retirée par l'admin : notée sur la ligne du modèle, pour que le rattrapage ne la remette pas
          const main = items.find(i => !/^Musique/.test(i.label || ''));
          if (main && main.id != null) await fetch(base + '/rest/v1/order_items?id=eq.' + encodeURIComponent(main.id), { method: 'PATCH', headers: svc(),
            body: JSON.stringify({ details: Object.assign({}, main.details, { supplement_musique: '0', prix_total: String(price) }) }) });
        }
        return res.status(200).json({ ok: true });
      }
      await fetch(base + '/rest/v1/order_items?order_id=eq.' + enc, { method: 'PATCH', headers: svc(), body: JSON.stringify({ unit_price_dt: price }) });
      return res.status(200).json({ ok: true });
    }

    if (body.action !== 'create') return res.status(400).json({ error: 'Action inconnue' });
    const event = clean(body.event, 120), name = clean(body.name, 120), email = clean(body.email, 160), phone = clean(body.phone, 40), link = clean(body.link, 300);
    if (event.length < 2 || name.length < 2) return res.status(400).json({ error: 'Événement et nom du client requis' });
    if (email && !EMAIL_RE.test(email)) return res.status(400).json({ error: 'E-mail invalide' });
    if (link && !/^https:\/\/[^\s]+$/.test(link)) return res.status(400).json({ error: 'Lien invalide (https://…)' });

    const o = await fetch(base + '/rest/v1/orders?select=id,reference', { method: 'POST', headers: svc({ Prefer: 'return=representation' }),
      body: JSON.stringify({ kind: 'sur_mesure', customer_name: name, customer_email: email || 'farhacontact0@gmail.com', customer_phone: phone || null,
        total_dt: price, payment_status: 'unpaid', processing_status: 'completed' }) });
    const ot = await o.text();
    if (!o.ok) { console.error('order-custom: commande', o.status, ot.slice(0, 200)); return res.status(502).json({ error: 'Création impossible : ' + (JSON.parse(ot || '{}').message || o.status) }); }
    const order = JSON.parse(ot)[0];
    const details = { evenement: event, lien: link || undefined, personnalisee: 'Oui (lien externe)' };
    const it = await fetch(base + '/rest/v1/order_items', { method: 'POST', headers: svc({ Prefer: 'return=minimal' }),
      body: JSON.stringify({ order_id: order.id, template_id: null, label: 'Personnalisée · ' + event, unit_price_dt: price, quantity: 1, details }) });
    if (!it.ok) console.error('order-custom: article', it.status, (await it.text()).slice(0, 200));
    return res.status(201).json({ id: order.id, reference: order.reference });
  } catch (e) {
    console.error('order-custom:', e.message);
    return res.status(502).json({ error: 'Action impossible pour le moment' });
  }
};
