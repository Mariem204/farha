// Farha · /api/idea — demande « Personnaliser mon invitation » : envoie automatiquement le récapitulatif à l'équipe Farha
//  - par e-mail (Brevo), avec les images d'inspiration en pièces jointes ;
//  - sur WhatsApp (CallMeBot), sur le numéro de l'équipe.
// Variables d'environnement Vercel :
//   BREVO_API_KEY, FARHA_SENDER_EMAIL, FARHA_ADMIN_EMAIL   (comme /api/payment-email)
//   CALLMEBOT_API_KEY   clé CallMeBot reçue sur le WhatsApp de l'équipe (sans elle, pas d'envoi WhatsApp)
//   FARHA_WHATSAPP      numéro qui reçoit les demandes, indicatif compris (par défaut 21692891770)

const MAX_PER_IP_10_MIN = 5;
const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 1200 * 1024;

const text = require('./_lib/text');
const { esc, EMAIL_RE } = text;
const { allowMethods, sameOrigin, readJson, rateLimit } = require('./_lib/http');
const brevo = require('./_lib/brevo');

const limit = rateLimit(MAX_PER_IP_10_MIN);
// Champs du formulaire : les retours à la ligne sont gardés.
const clean = (v, max) => text.clean(v, max, { keep: 'newlines' });

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowMethods(req, res, ['POST'])) return;
  if (!sameOrigin(req, res, { required: true })) return;
  if (!limit.ok(req)) return res.status(429).json({ error: 'Trop de demandes, réessayez plus tard.' });

  const key = brevo.brevoKey();
  const waKey = (process.env.CALLMEBOT_API_KEY || '').trim();
  if (!key && !waKey) return res.status(503).json({ error: 'Service non configuré' });

  const body = readJson(req);
  if (!body || typeof body !== 'object') return res.status(400).json({ error: 'Requête invalide' });

  const f = {
    client: clean(body.client, 80), email: clean(body.email, 120), whatsapp: clean(body.whatsapp, 30),
    event: clean(body.event, 60), names: clean(body.names, 120), date: clean(body.date, 20), place: clean(body.place, 150),
    colors: clean(body.colors, 300), ambiance: clean(body.ambiance, 40), idea: clean(String(body.idea || '').replace(/\r/g, ''), 2000)
  };
  const missing = Object.keys(f).filter(k => !f[k]);
  if (missing.length) return res.status(400).json({ error: 'Champs manquants', champs: missing });
  if (!EMAIL_RE.test(f.email)) return res.status(400).json({ error: 'E-mail invalide' });
  // numéro tunisien : 8 chiffres (l'indicatif 216 / 00216 est accepté)
  let digits = f.whatsapp.replace(/\D/g, '');
  if (/^00216\d{8}$/.test(digits)) digits = digits.slice(5); else if (/^216\d{8}$/.test(digits)) digits = digits.slice(3);
  if (!/^\d{8}$/.test(digits)) return res.status(400).json({ error: 'Le numéro WhatsApp doit contenir 8 chiffres' });
  f.whatsapp = '+216 ' + digits.replace(/^(\d{2})(\d{3})(\d{3})$/, '$1 $2 $3');

  // images d'inspiration (facultatives) : JPEG / PNG / WebP déjà réduites par le navigateur
  const attachment = [];
  for (const im of (Array.isArray(body.images) ? body.images : []).slice(0, MAX_IMAGES)) {
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(im && im.data || ''));
    if (!m) continue;
    if (m[2].length * 0.75 > MAX_IMAGE_BYTES) continue;
    const name = clean(im.name, 80).replace(/[^\w.\- ]/g, '_') || 'inspiration';
    attachment.push({ name: name.replace(/\.[a-z0-9]+$/i, '') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]), content: m[2] });
  }

  const rows = [
    ['Nom', f.client], ['E-mail', f.email], ['WhatsApp', f.whatsapp], ['Événement', f.event], ['Prénoms', f.names],
    ['Date', f.date], ['Lieu', f.place], ['Couleurs', f.colors], ['Ambiance', f.ambiance],
    ['Images d’inspiration', attachment.length ? attachment.length + ' en pièce jointe' : 'aucune']
  ];
  const wa = 'https://wa.me/216' + digits;
  const html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;background:#faf7f5;padding:24px">' +
    '<div style="max-width:600px;margin:auto;background:#fff;border-radius:14px;padding:26px;border:1px solid #eadfd6">' +
    '<div style="font-size:22px;color:#551d30;font-weight:bold;margin-bottom:6px">Farha ✦</div>' +
    '<h1 style="font-size:19px;color:#551d30;margin:0 0 14px">Nouvelle demande · Personnaliser mon invitation</h1>' +
    '<table style="border-collapse:collapse;margin:0 0 16px">' + rows.map(([k, v]) =>
      '<tr><td style="padding:6px 14px 6px 0;color:#8a7a70;white-space:nowrap;vertical-align:top">' + esc(k) + '</td><td style="padding:6px 0;color:#29252c">' + esc(v) + '</td></tr>').join('') + '</table>' +
    '<div style="padding:14px 16px;background:#faf3ec;border-radius:10px;white-space:pre-wrap">' + esc(f.idea) + '</div>' +
    '<p style="margin:16px 0 0"><a href="' + esc(wa) + '" style="color:#8d4565">Répondre sur WhatsApp</a> · <a href="mailto:' + esc(f.email) + '" style="color:#8d4565">Répondre par e-mail</a></p>' +
    '</div></div>';
  const txt = ['Nouvelle demande · Personnaliser mon invitation', '', ...rows.map(([k, v]) => k + ' : ' + v), '', 'Idée :', f.idea].join('\n');

  // résumé WhatsApp (texte seul ; les images partent par e-mail)
  const waText = ['✦ Nouvelle demande Farha · Personnaliser mon invitation ✦', '',
    'Nom : ' + f.client, 'E-mail : ' + f.email, 'WhatsApp : ' + f.whatsapp, '',
    'Événement : ' + f.event, 'Prénoms : ' + f.names, 'Date : ' + f.date, 'Lieu : ' + f.place,
    'Couleurs : ' + f.colors, 'Ambiance : ' + f.ambiance, '', 'Idée :', f.idea.slice(0, 1200), '',
    'Images d’inspiration : ' + (attachment.length ? attachment.length + ' (dans l’e-mail)' : 'aucune'),
    'Répondre : ' + wa].join('\n');

  limit.hit(req);
  const sendMail = async () => {
    if (!key) return false;
    const r = await brevo.sendMail(key, { to: [{ email: brevo.adminEmail() }], replyTo: { email: f.email, name: f.client },
      subject: 'Farha · Nouvelle demande — ' + f.names + ' (' + f.event + ')', html, text: txt, attachment });
    if (!r.ok) console.error('idea: brevo', r.status, (await r.text()).slice(0, 200));
    return r.ok;
  };
  const sendWhatsApp = async () => {
    if (!waKey) return false;
    const to = (process.env.FARHA_WHATSAPP || '21692891770').replace(/\D/g, '');
    const r = await fetch('https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(to) +
      '&text=' + encodeURIComponent(waText) + '&apikey=' + encodeURIComponent(waKey));
    const t = await r.text();
    const ok = r.ok && !/error|invalid|not allowed/i.test(t.slice(0, 400));
    if (!ok) console.error('idea: whatsapp', r.status, t.replace(/<[^>]+>/g, ' ').slice(0, 200));
    return ok;
  };
  const [mail, whatsapp] = await Promise.all([sendMail().catch(e => { console.error('idea: e-mail', e.message); return false; }),
    sendWhatsApp().catch(e => { console.error('idea: whatsapp', e.message); return false; })]);
  if (!mail && !whatsapp) return res.status(502).json({ error: 'Envoi impossible' });
  return res.status(201).json({ ok: true, email: mail, whatsapp, images: attachment.length });
};
