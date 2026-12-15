// Farha · outils texte partagés par les fonctions /api (le dossier « _lib » n'est pas une route Vercel).

// Caractères de contrôle remplacés par une espace. Selon le champ, on garde les retours à la ligne
// (messages sur plusieurs lignes) et parfois les tabulations.
const CONTROL = {
  none: /[\u0000-\u001f\u007f]/g,           // tout est remplacé (champs sur une ligne)
  newlines: /[\u0000-\u0009\u000b-\u001f\u007f]/g, // garde \n
  tabsNewlines: /[\u0000-\u0008\u000b-\u001f\u007f]/g // garde \t et \n
};

// Texte reçu du navigateur : sans caractères de contrôle, sans espaces autour, coupé à `max` caractères.
//   keep     : 'none' (défaut), 'newlines' ou 'tabsNewlines'
//   nullable : true → null au lieu d'une chaîne vide
function clean(v, max, opts) {
  const o = opts || {};
  const s = v == null ? '' : String(v).replace(CONTROL[o.keep || 'none'], ' ').trim().slice(0, max);
  return o.nullable && !s ? null : s;
}

// Échappement HTML (e-mails, pages renvoyées par le serveur).
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ENTITIES[c]);
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

module.exports = { clean, esc, EMAIL_RE };
