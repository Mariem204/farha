// Farha · envoi d'e-mails par l'API Brevo, partagé par les fonctions /api.
// Variables d'environnement Vercel : BREVO_API_KEY, FARHA_SENDER_EMAIL, FARHA_ADMIN_EMAIL.

const DEFAULT_EMAIL = 'farhacontact0@gmail.com';
const brevoKey = () => (process.env.BREVO_API_KEY || '').trim();
const senderEmail = () => (process.env.FARHA_SENDER_EMAIL || DEFAULT_EMAIL).trim();
const adminEmail = () => (process.env.FARHA_ADMIN_EMAIL || DEFAULT_EMAIL).trim();

// Envoie un e-mail (expéditeur « Farha »). `mail` : { to: [{ email, name }], replyTo?, subject, html, text, attachment? }.
// Renvoie la réponse fetch ; l'appelant décide quoi faire d'un refus.
function sendMail(key, mail) {
  const payload = { sender: { name: 'Farha', email: mail.sender || senderEmail() }, to: mail.to };
  if (mail.replyTo) payload.replyTo = mail.replyTo;
  Object.assign(payload, { subject: mail.subject, htmlContent: mail.html, textContent: mail.text });
  if (mail.attachment && mail.attachment.length) payload.attachment = mail.attachment;
  return fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload)
  });
}

module.exports = { brevoKey, senderEmail, adminEmail, sendMail, DEFAULT_EMAIL };
