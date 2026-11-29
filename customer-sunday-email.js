// Sunday 89-cent wing day email, sent to the whole
// customer list from /email-admin. The design lives in marketing/wingo-sunday-89-email.html;
// each recipient gets their own first name and unsubscribe link.
const fs = require('fs');
const path = require('path');

const ID = 'all-sunday-89-wings-2026-12';
const LABEL = 'Wing-O Sunday: 89¢ wings';
const SUBJECT = '\u{1F357} Sunday = 89¢ wings. 10 for $8.90';
const TEMPLATE = fs.readFileSync(path.join(__dirname, 'marketing', 'wingo-sunday-89-email.html'), 'utf8');
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function render({ name, unsubUrl }) {
  const first = String(name || '').trim().split(/\s+/)[0];
  return TEMPLATE
    .split('{{FIRST_NAME}}').join(first ? esc(first) : 'wing fan')
    .split('{{UNSUBSCRIBE_URL}}').join(esc(unsubUrl));
}

module.exports = { ID, LABEL, SUBJECT, render };
