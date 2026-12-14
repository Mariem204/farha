// Farha · /api/payment-email — e-mails envoyés quand le client clique sur « Cliquer pour payer ».
// Fonction serveur Vercel (Node.js, sans dépendance), envoi via l'API Brevo. Variables d'environnement Vercel :
//   BREVO_API_KEY       clé API Brevo (xkeysib-...) — jamais dans le code.
//   FARHA_SENDER_EMAIL  expéditeur validé dans Brevo (par défaut farhacontact0@gmail.com)
//   FARHA_ADMIN_EMAIL   destinataire des commandes (par défaut farhacontact0@gmail.com)
// Deux e-mails : le client reçoit le prix et les coordonnées bancaires (Banque Zitouna) ; l'admin reçoit la commande et le lien
// non flouté de l'invitation, à envoyer au client après réception du virement.
// Le texte des e-mails est construit ici : le navigateur n'envoie que des champs courts, jamais de contenu libre.

// Coordonnées bancaires envoyées au client pour le virement. Elles sont lues dans les variables
// d'environnement Vercel (le dépôt est public : aucune donnée bancaire dans le code) :
//   FARHA_BANK_TITULAIRE, FARHA_BANK_BANQUE, FARHA_BANK_RIB, FARHA_BANK_IBAN, FARHA_BANK_BIC
function bank() {
  const v = k => (process.env[k] || '').trim();
  return { titulaire: v('FARHA_BANK_TITULAIRE'), banque: v('FARHA_BANK_BANQUE'), rib: v('FARHA_BANK_RIB'), iban: v('FARHA_BANK_IBAN'), bic: v('FARHA_BANK_BIC') };
}
// Téléphone et WhatsApp de l'équipe, affichés en signature de l'e-mail client.
const PHONE = '+216 92 891 770';
const MAX_PER_IP_10_MIN = 5; // limite anti-abus (par instance serveur)
const recent = new Map();

function clean(v, max) {
  if (v == null) return '';
  return String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function money(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 10000 ? Math.round(n * 1000) / 1000 : null;
}

// Mise en page commune : un titre, des lignes « libellé : valeur », puis un paragraphe de fin.
function page(title, intro, rows, outro, box) {
  const lines = rows.filter(r => r[1] !== '' && r[1] != null).map(([k, v, link]) =>
    '<tr><td style="padding:6px 12px 6px 0;color:#8a7a70;white-space:nowrap;vertical-align:top">' + esc(k) + '</td><td style="padding:6px 0;color:#29252c">' +
    (link ? '<a href="' + esc(v) + '" style="color:#8d4565;word-break:break-all">' + esc(v) + '</a>' : esc(v)) + '</td></tr>').join('');
  return '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;background:#faf7f5;padding:24px">' +
    '<div style="max-width:560px;margin:auto;background:#fff;border-radius:14px;padding:28px;border:1px solid #eadfd6">' +
    '<div style="font-size:22px;color:#551d30;font-weight:bold;margin-bottom:6px">Farha ✦</div>' +
    '<h1 style="font-size:20px;color:#551d30;margin:0 0 14px">' + esc(title) + '</h1>' +
    intro.map(p => '<p style="margin:0 0 12px">' + esc(p) + '</p>').join('') +
    '<table style="border-collapse:collapse;margin:8px 0 16px">' + lines + '</table>' +
    (box ? '<div style="margin:4px 0 18px;padding:14px 16px;border-radius:10px;background:#fbf1e6;border:1px dashed #c9a27a">' +
      '<div style="font-size:12px;font-weight:bold;letter-spacing:.06em;text-transform:uppercase;color:#8d4565;margin-bottom:6px">' + esc(box.title) + '</div>' +
      // lien en texte (pas de balise <a>) : Brevo ne le remplace pas par son adresse de suivi (sendibt3.com), on copie le vrai lien
      (box.ok ? '<span style="color:#8d4565;word-break:break-all;font-size:16px;font-weight:600;user-select:all">' + esc(box.value) + '</span>' : '<span style="color:#29252c">' + esc(box.value) + '</span>') + '</div>' : '') +
    outro.map(p => '<p style="margin:0 0 12px">' + esc(p) + '</p>').join('') +
    '</div></div>';
}
function text(title, intro, rows, outro, box) {
  return [title, '', ...intro, '', ...rows.filter(r => r[1] !== '' && r[1] != null).map(([k, v]) => k + ' : ' + v), '', ...(box ? [box.title + ' : ' + box.value, ''] : []), ...outro].join('\n');
}

async function send(key, sender, to, replyTo, subject, html, txt) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sender: { name: 'Farha', email: sender }, to: [to], replyTo, subject, htmlContent: html, textContent: txt })
  });
  if (!r.ok) {
    const t = await r.text();
    let code = null, message = null; try { const j = JSON.parse(t); code = j.code || null; message = String(j.message || '').slice(0, 160) || null; } catch (e) {}
    throw Object.assign(new Error('Brevo ' + r.status + ' ' + t.slice(0, 200)), { status: r.status, code, brevoMessage: message });
  }
}

// ---- WhatsApp automatique au client (API WhatsApp Cloud de Meta) ----
// Message envoyé au numéro saisi par le client dès qu'il confirme sa commande. Meta n'accepte, pour un premier message
// envoyé par une entreprise, qu'un modèle de message approuvé dans WhatsApp Manager : le texte « Aslemaaa ! Ici la team
// FARHA 💌✨ … » est donc enregistré là-bas, pas ici. Variables d'environnement Vercel (rien n'est envoyé sans elles) :
//   WHATSAPP_TOKEN            jeton d'accès permanent (utilisateur système) — jamais dans le code
//   WHATSAPP_PHONE_NUMBER_ID  identifiant du numéro WhatsApp Business de Farha
//   WHATSAPP_TEMPLATE         nom du modèle approuvé (par défaut farha_commande_recue)
//   WHATSAPP_TEMPLATE_LANG    langue du modèle (par défaut fr)
function waNumber(v) {
  let d = String(v || '').replace(/[^0-9+]/g, '');
  if (d.startsWith('+')) d = d.slice(1); else if (d.startsWith('00')) d = d.slice(2);
  d = d.replace(/\D/g, '');
  if (/^[2-9]\d{7}$/.test(d)) d = '216' + d;          // numéro tunisien saisi sans indicatif
  return /^\d{10,15}$/.test(d) ? d : '';
}
async function sendWhatsApp(phone) {
  const token = (process.env.WHATSAPP_TOKEN || '').trim(), id = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  if (!token || !/^\d{5,30}$/.test(id)) return null;   // pas configuré : rien n'est envoyé
  const to = waNumber(phone); if (!to) return false;
  const tpl = (process.env.WHATSAPP_TEMPLATE || 'farha_commande_recue').trim(), lang = (process.env.WHATSAPP_TEMPLATE_LANG || 'fr').trim();
  try {
    const r = await fetch('https://graph.facebook.com/v21.0/' + id + '/messages', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template', template: { name: tpl, language: { code: lang } } })
    });
    if (!r.ok) { console.error('payment-email: whatsapp', r.status, (await r.text()).slice(0, 300)); return false; }
    return true;
  } catch (e) { console.error('payment-email: whatsapp', e.message); return false; }
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Méthode non autorisée' }); }

  // Uniquement depuis le site lui-même (même domaine).
  const origin = req.headers.origin;
  if (!origin) return res.status(403).json({ error: 'Origine refusée' });
  try { if (new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'Origine refusée' }); }
  catch (e) { return res.status(403).json({ error: 'Origine refusée' }); }

  const key = process.env.BREVO_API_KEY || '';
  const sender = process.env.FARHA_SENDER_EMAIL || 'farhacontact0@gmail.com';
  const admin = process.env.FARHA_ADMIN_EMAIL || 'farhacontact0@gmail.com';
  if (!key) return res.status(503).json({ error: 'Envoi d’e-mails non configuré' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ error: 'Requête invalide' });
  if (JSON.stringify(body).length > 12000) return res.status(413).json({ error: 'Requête trop volumineuse' });

  const c = body.customer || {}, o = body.order || {};
  const customer = { name: clean(c.name, 120), email: clean(c.email, 160), phone: clean(c.phone, 40), address: clean(c.address, 300) };
  if (customer.name.length < 2) return res.status(400).json({ error: 'Nom manquant' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customer.email)) return res.status(400).json({ error: 'E-mail invalide' });
  const order = {
    reference: clean(body.reference, 40), model: clean(o.model, 120), names: clean(o.names, 160), date: clean(o.date, 80), eventDate: clean(o.event_date, 60),
    category: clean(o.category, 40), place: clean(o.place, 200), music: clean(o.music, 120), base: money(o.base), musicPrice: money(o.music_price), total: money(o.total)
  };
  if (!order.model || order.total == null || order.base == null) return res.status(400).json({ error: 'Commande invalide' });
  // Le lien doit ouvrir une invitation de ce site (ou du site principal).
  const link = clean(body.link, 8000);
  let linkOk = false;
  // lien complet (#i=…) ou lien court www.invitation-digitale.tn/<collection>-<prénoms>
  try { const u = new URL(link); linkOk = u.protocol === 'https:' && (u.host === req.headers.host || u.host === 'farha-bay.vercel.app' || /^(www\.)?invitation-digitale\.tn$/.test(u.host)) &&
    (/^#i=[A-Za-z0-9_-]+$/.test(u.hash) || (!u.hash && !u.search && /^\/(mariage|henna|wteya|hammam|fiancailles|anniversaire|baby-shower|bridal-party|tahara|soutenance|naissance|fete)-[a-z0-9-]{1,80}$/.test(u.pathname))); } catch (e) {}

  // Limite comptée uniquement sur les demandes valides.
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'inconnu';
  const now = Date.now(), list = (recent.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  if (list.length >= MAX_PER_IP_10_MIN) return res.status(429).json({ error: 'Trop de demandes, réessayez plus tard.' });
  list.push(now); recent.set(ip, list);

  // Date et heure de la commande (heure de Tunis).
  const placedAt = new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Tunis', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const ref = order.reference || 'en attente';
  // Motif du virement : « Cadeau mariage », « Cadeau henna », « Cadeau fiançailles »…
  const MOTIF = { 'Mariage': 'Mariage', '7enna': 'Henna', 'Wteya': 'Wtiya', '7amem': 'Hammam', 'Fiançailles': 'Fiançailles', 'Anniversaire': 'Anniversaire', 'Baby shower': 'Baby shower',
    'Bridal party': 'Bridal party', 'Tahara': 'Tahara', 'Diplôme': 'Soutenance', 'Naissance': 'Naissance' };
  const kind = MOTIF[order.category];
  const motif = kind ? 'Cadeau ' + kind.toLowerCase() : 'Cadeau';
  const recap = [['Commande passée le', placedAt], ['Modèle', order.model], ['Invitation', order.names], ['Date de l’événement', order.date], ['Lieu', order.place],
    ['Musique', order.music], ['Prix de l’invitation', order.base + ' DT'], ...(order.musicPrice ? [['Prix de la musique', order.musicPrice + ' DT']] : []),
    ['Total à régler', order.total + ' DT']];

  const BANK = bank();
  // E-mail client : prix et virement.
  const cTitle = 'Votre invitation est prête ✦';
  const cIntro = ['Bonjour ' + customer.name + ',', 'Merci pour votre commande sur Farha ! Voici le récapitulatif et les informations pour le règlement.'];
  const cRows = [['Référence de la commande', ref], ...recap,
    ['Titulaire du compte', BANK.titulaire], ['Banque', BANK.banque], ['RIB', BANK.rib], ['Motif du virement', motif]];
  // sans RIB configuré, le client est prévenu qu'on lui envoie les coordonnées
  const noBank = !BANK.rib;
  const cOutro = [noBank ? 'L’équipe Farha vous envoie les coordonnées bancaires pour le virement de ' + order.total + ' DT.' : 'Pour confirmer votre commande, effectuez un virement de ' + order.total + ' DT avec le motif ci-dessus.',
    'Dès réception du virement, l’équipe Farha vous envoie le lien de votre invitation, prêt à partager avec vos invités.',
    'Une question ? Répondez simplement à cet e-mail.', 'L’équipe Farha ✦ · Téléphone et WhatsApp : ' + PHONE];

  // E-mail admin : commande complète et lien non flouté.
  const aTitle = 'Nouvelle commande' + (order.reference ? ' ' + order.reference : '') + ' — ' + (order.names || customer.name);
  const aRows = [['Référence back-office', order.reference || 'Non enregistrée dans le back-office (vérifier la configuration Supabase)'], ['Client', customer.name], ['E-mail', customer.email], ['Téléphone', customer.phone],
    ['Adresse', customer.address], ...recap, ['Motif attendu', motif]];
  // Lien réservé à Farha : hors du récapitulatif client, dans un encadré à part.
  const aBox = { title: 'Réservé à Farha · lien de l’invitation (à envoyer au client après le virement)', value: linkOk ? link : 'Lien non valide, à recréer depuis le back-office', ok: linkOk };
  const aIntro = ['Un client vient de cliquer sur « Payer ». Il a reçu le RIB par e-mail.'];
  const aOutro = ['Cet e-mail est interne : le client ne l’a pas reçu. Après réception du virement, envoyez-lui le lien encadré ci-dessus.'];

  try {
    await send(key, sender, { email: customer.email, name: customer.name }, { email: admin, name: 'Farha' },
      'Farha · Votre commande' + (order.reference ? ' ' + order.reference : '') + ' et les détails du paiement', page(cTitle, cIntro, cRows, cOutro), text(cTitle, cIntro, cRows, cOutro));
  } catch (e) {
    console.error('payment-email: client', e.message);
    // Diagnostic sans révéler la clé : son type (préfixe) et sa longueur.
    const kind = /^xkeysib-/.test(key) ? 'api' : /^xsmtpsib-/.test(key) ? 'smtp' : 'inconnu';
    return res.status(502).json({ error: 'E-mail client non envoyé', status: e.status || null, brevo: e.code || null, message: e.brevoMessage || null,
      cle: { type: kind, longueur: key.length, espaces: key !== key.trim() } });
  }
  const whatsapp = await sendWhatsApp(customer.phone);
  try {
    await send(key, sender, { email: admin, name: 'Farha' }, { email: customer.email, name: customer.name },
      '[Interne] Farha · ' + aTitle, page(aTitle, aIntro, aRows, aOutro, aBox), text(aTitle, aIntro, aRows, aOutro, aBox));
  } catch (e) {
    console.error('payment-email: admin', e.message);
    return res.status(207).json({ client: true, admin: false, whatsapp });
  }
  return res.status(200).json({ client: true, admin: true, whatsapp });
};
