// Farha · /api/orders — enregistre une commande envoyée par le site public.
// Fonction serveur Vercel (Node.js, sans dépendance). Variables d'environnement à définir dans Vercel :
//   SUPABASE_URL               https://xxxx.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY  clé « service_role » (ou « secret » sb_secret_...) — jamais dans le code.
// Le prix est toujours recalculé ici depuis la base : le montant envoyé par le navigateur est ignoré.
// Étape 5 : chaque commande de modèle crée aussi son invitation (lien /i/<slug>) :
//   test gratuit → publiée tout de suite ; commande payante → brouillon, publiée par l'admin.

const SUR_MESURE_PRICE = 120;         // Création sur mesure, en DT (170 DT d'origine, -66 % pendant la promo)
const SUR_MESURE_ORIGINAL = 170;
const MUSIC_PRICE = 5;               // musique d'ambiance choisie dans le formulaire (+5 DT)
// Prix fixés par catégorie : ils passent avant ceux de l'admin.
const FIXED_PRICES = { 'Mariage': 86, 'Anniversaire': 24, '7enna': 36, 'Wteya': 86, '7amem': 37, 'Baby shower': 36, 'Fiançailles': 30, 'Bridal party': 36 };
// Prix d'origine (barrés sur le site) et promo Happy Friday : -66 % sur le prix d'origine,
// du 20 au 27 novembre 2026 inclus (heure de Tunis). Même calcul que le site (FARHA-PRIX-CARTES).
const ORIGINAL_PRICES = { 'Mariage': 116, 'Anniversaire': 29, '7enna': 45, 'Wteya': 116, '7amem': 57, 'Baby shower': 41, 'Bridal party': 45, 'Fiançailles': 50, 'Diplôme': 28, 'Tahara': 28 };
const PROMO = { start: Date.UTC(2026, 10, 19, 23, 0, 0), end: Date.UTC(2026, 10, 27, 23, 0, 0), keep: 0.34 };
function promoPrice(category, regular) {
  const now = Date.now();
  if (now < PROMO.start || now >= PROMO.end) return regular;
  return Math.round((ORIGINAL_PRICES[category] || regular) * PROMO.keep);
}
// Modèles servis en fichiers (/templates/*.html) qui ne sont pas encore dans la table « templates » de Supabase :
// la commande est quand même enregistrée, au prix fixe de leur catégorie (sans lien /i/<slug>).
const FILE_TEMPLATES = {
  'save-the-date-olive': ['Olive', 'Mariage'], 'enchanted-garden': ['Jardin enchanté', 'Mariage'], 'bord-de-mer': ['Les vagues', 'Mariage'],
  'perla': ['Perla', 'Mariage'], 'carthage': ['Carthage', 'Mariage'], 'lotus-wedding': ['Mariage · Lotus', 'Mariage'],
  'henna-rideau-rouge': ['Henna', '7enna'], 'henna-sultan': ['حنة السلطان', '7enna'],
  'anniversaire-dino': ['Dino Jungle', 'Anniversaire'], 'anniversaire-super-heros': ['Spiderman', 'Anniversaire'], 'huntrixConcert': ['Huntrix', 'Anniversaire'],
  'baby-shower': ['Fille ou garçon ?', 'Baby shower'], 'outeya-gold': ['الوطية · Gold', 'Wteya'], 'wteya-roses': ['وطية الورد · Roses', 'Wteya'], 'hammam-arousa': ['حمام العروسة · Rose', '7amem'], 'tahara-khitan': ['ختان ولدنا · Bleu royal', 'Tahara'],
  'forest-wedding': ['Forêt', 'Mariage'], 'jacaranda': ['Jacaranda', 'Mariage'], 'orchid-wedding': ['Orchidée', 'Mariage'], 'neon-coast': ['Neon Coast', 'Anniversaire'], 'anniversaire-vahine': ['Petite Vahiné', 'Anniversaire'], 'anniversaire-blocs': ['Monde de Blocs', 'Anniversaire'], 'mariage-pivoines': ['Portes de Pivoines', 'Mariage'], 'mariage-ivoire': ['Ivoire & Enveloppe', 'Mariage'], 'mariage-verdure': ['Verdure Blush', 'Mariage'], 'mariage-medaillon': ['Médaillon', 'Mariage'], 'fiancailles-roses': ['Écrin de roses', 'Fiançailles'], 'mariage-olive-encre': ['Olive & encre', 'Mariage'], 'mariage-sentier': ['Sentier des amoureux', 'Mariage'], 'mariage-journal': ['The Wedding Times', 'Mariage'], 'mariage-rose-perles': ['Rose & Perles', 'Mariage'], 'fiancailles-vert': ['Vert & marron', 'Fiançailles'], 'fiancailles-voilee': ['Vert & marron · voilée', 'Fiançailles'], 'fiancailles-cle': ['La Clé d’or', 'Fiançailles'], 'single-bye-bye': ['Single bye bye', 'Bridal party']
};
const MAX_PER_EMAIL_10_MIN = 5;       // Limite anti-abus
const KINDS = ['template', 'test', 'sur_mesure'];

function clean(v, max) {
  if (v == null) return null;
  const s = String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return s ? s.slice(0, max) : null;
}

// Détails libres (prénoms, date, lieu…) : uniquement des textes courts, 30 champs au plus.
function cleanDetails(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  Object.keys(obj).slice(0, 30).forEach(k => {
    const key = clean(k, 40);
    const val = obj[k];
    if (!key || val == null || typeof val === 'object') return;
    const s = clean(val, 2000);
    if (s && !/^blob:/i.test(s)) out[key] = s;
  });
  return out;
}

// Champs de l'invitation (ceux de readData() dans le site), sans le nom du modèle ajouté pour l'admin.
const INVITATION_FIELDS = ['bride', 'groom', 'date', 'time', 'place', 'map', 'message', 'color', 'music'];

function slugBase(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}
function randomSuffix() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  const b = require('crypto').randomBytes(6);
  return Array.from(b, x => a[x % a.length]).join('');
}

function headers(key, extra) {
  const h = Object.assign({ apikey: key, 'Content-Type': 'application/json' }, extra || {});
  if (/^eyJ/.test(key)) h.Authorization = 'Bearer ' + key; // ancienne clé JWT service_role
  return h;
}

async function rest(base, key, path, opts) {
  const r = await fetch(base + '/rest/v1/' + path, Object.assign({}, opts, { headers: headers(key, opts && opts.headers) }));
  const text = await r.text();
  const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw Object.assign(new Error((data && data.message) || 'Erreur base de données'), { status: r.status, code: data && data.code });
  return data;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Méthode non autorisée' }); }

  // Uniquement depuis le site lui-même (même domaine).
  const origin = req.headers.origin;
  if (origin) {
    try { if (new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'Origine refusée' }); }
    catch (e) { return res.status(403).json({ error: 'Origine refusée' }); }
  }

  // Tolère les petites erreurs de saisie dans Vercel : espaces, « / » final, « /rest/v1 ».
  const base = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base) || !key) {
    return res.status(503).json({ error: 'Service non configuré', manque: [!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base) && 'SUPABASE_URL', !key && 'SUPABASE_SERVICE_ROLE_KEY'].filter(Boolean) });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ error: 'Requête invalide' });
  if (JSON.stringify(body).length > 20000) return res.status(413).json({ error: 'Requête trop volumineuse' });

  const kind = KINDS.includes(body.kind) ? body.kind : null;
  const c = body.customer || {};
  const customer = {
    name: clean(c.name, 120),
    email: clean(c.email, 160),
    phone: clean(c.phone, 40),
    address: clean(c.address, 300)
  };
  if (!kind) return res.status(400).json({ error: 'Type de commande invalide' });
  if (!customer.name || customer.name.length < 2) return res.status(400).json({ error: 'Nom manquant' });
  if (!customer.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customer.email)) return res.status(400).json({ error: 'E-mail invalide' });
  const details = cleanDetails(body.details);

  let step = 'limite';  // étape en cours, renvoyée en cas d'erreur pour faciliter le diagnostic
  try {
    // Limite : 5 commandes par e-mail sur 10 minutes.
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const recent = await rest(base, key,
      'orders?select=id&customer_email=ilike.' + encodeURIComponent(customer.email.replace(/[%_*,()]/g, '')) +
      '&created_at=gte.' + encodeURIComponent(since));
    if (recent.length >= MAX_PER_EMAIL_10_MIN) return res.status(429).json({ error: 'Trop de demandes, réessayez plus tard.' });

    // Prix et libellé calculés côté serveur.
    let template = null, unit = 0, label, fileSlug = '';
    if (kind === 'sur_mesure') {
      const now = Date.now();
      unit = now >= PROMO.start && now < PROMO.end ? Math.round(SUR_MESURE_ORIGINAL * PROMO.keep) : SUR_MESURE_PRICE;
      label = 'Création sur mesure';
    } else {
      const slug = clean(body.template_slug, 40);
      if (!slug || !/^[a-zA-Z0-9-]{2,40}$/.test(slug)) return res.status(400).json({ error: 'Modèle invalide' });
      step = 'modele';
      const rows = await rest(base, key,
        'templates?select=id,name,price_dt,status,category:categories(name,default_price_dt,is_active)&slug=eq.' + encodeURIComponent(slug));
      template = rows[0];
      const file = !template && FILE_TEMPLATES[slug];
      if (file) {
        fileSlug = slug;
        // modèle en fichier, absent de la base : prix fixe de sa catégorie
        template = null;
        unit = kind === 'test' ? 0 : promoPrice(file[1], FIXED_PRICES[file[1]]);
        label = file[0] + ' (' + file[1] + ')' + (kind === 'test' ? ' (test gratuit)' : '');
      } else {
        if (!template || template.status !== 'active' || !template.category || !template.category.is_active) {
          return res.status(400).json({ error: 'Modèle indisponible' });
        }
        const fixed = FIXED_PRICES[template.category.name];
        unit = kind === 'test' ? 0 : promoPrice(template.category.name, Number(fixed != null ? fixed : template.price_dt != null ? template.price_dt : template.category.default_price_dt));
        label = template.name + (kind === 'test' ? ' (test gratuit)' : '');
      }
    }

    // supplément musique (modèles payants) : ajouté au total, sur une ligne à part
    const music = kind === 'template' && details.music_type ? MUSIC_PRICE : 0;
    if (kind === 'template') { details.prix_modele = String(unit); details.supplement_musique = String(music); details.prix_total = String(unit + music); }
    step = 'commande';
    const [order] = await rest(base, key, 'orders?select=id,reference,total_dt', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        kind,
        customer_name: customer.name,
        customer_email: customer.email,
        customer_phone: customer.phone,
        customer_address: customer.address,
        total_dt: unit + music,
        payment_status: 'unpaid',
        processing_status: kind === 'test' ? 'completed' : 'new'
      })
    });
    step = 'article';
    await rest(base, key, 'order_items', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ order_id: order.id, template_id: template ? template.id : null, label, unit_price_dt: unit, quantity: 1, details })
    });
    if (music) await rest(base, key, 'order_items', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ order_id: order.id, template_id: null, label: 'Musique d’ambiance', unit_price_dt: music, quantity: 1, details: { music_type: details.music_type } })
    }).catch(e => console.error('orders: ligne musique', e.status || '', e.message));
    // Le lien /i/<slug> est un plus : s'il échoue, la commande reste enregistrée et l'admin la voit.
    let invitation = null;
    if (template) try {
      const data = {};
      INVITATION_FIELDS.forEach(k => { if (details[k]) data[k] = details[k]; });
      const status = kind === 'test' ? 'published' : 'draft';
      const slugStart = slugBase([data.bride, data.groom].filter(Boolean).join(' ')) || 'invitation';
      for (let i = 0; i < 3 && !invitation; i++) {
        try {
          [invitation] = await rest(base, key, 'invitations?select=slug,status', {
            method: 'POST',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({ slug: slugStart + '-' + randomSuffix(), order_id: order.id, template_id: template.id, data, status })
          });
        } catch (e) { if (e.status !== 409) throw e; } // lien déjà pris : nouveau tirage
      }
    } catch (e) { console.error('orders: invitation', e.status || '', e.code || '', e.message); }
    // Modèles en fichiers (absents de la table « templates ») : la clé des réponses des invités est gardée dans le
    // stockage (bucket privé « invitation-keys ») avec la commande, pour que /api/rsvp retrouve l'e-mail du client.
    if (!template && fileSlug) try {
      const data = {};
      INVITATION_FIELDS.forEach(k => { if (details[k]) data[k] = details[k]; });
      const kslug = (slugBase([data.bride, data.groom].filter(Boolean).join(' ')) || 'invitation') + '-' + randomSuffix();
      const put = () => fetch(base + '/storage/v1/object/invitation-keys/' + kslug + '.json', { method: 'POST',
        headers: headers(key, { 'Content-Type': 'application/json', 'x-upsert': 'false' }), body: JSON.stringify({ order_id: order.id, data, created: new Date().toISOString() }) });
      let r = await put();
      if (!r.ok && /bucket/i.test(await r.text())) {
        await fetch(base + '/storage/v1/bucket', { method: 'POST', headers: headers(key), body: JSON.stringify({ id: 'invitation-keys', name: 'invitation-keys', public: false, file_size_limit: 65536 }) });
        r = await put();
      }
      if (r.ok) invitation = { slug: kslug, status: kind === 'test' ? 'published' : 'draft' };
      else console.error('orders: clé invitée', r.status);
    } catch (e) { console.error('orders: clé invitée', e.message); }
    return res.status(201).json({
      reference: order.reference,
      total_dt: Number(order.total_dt),
      invitation: invitation ? { slug: invitation.slug, status: invitation.status } : null
    });
  } catch (e) {
    console.error('orders:', step, e.status || '', e.code || '', e.message);
    // Diagnostic sans révéler la clé : seulement son type.
    const cle = /^sb_secret_/.test(key) ? 'secret' : /^sb_publishable_/.test(key) ? 'publishable' : /^eyJ/.test(key) ? 'jwt' : 'inconnu';
    return res.status(500).json({ error: 'Enregistrement impossible pour le moment', etape: step, code: e.code || e.status || null, cle, detail: String(e.message || e).slice(0, 140) });
  }
};
