// Winnipeg Jets 99¢ wings night email, sent from /winnipeg-admin.
// One campaign per game night: add a line to NIGHTS below (and the date to JETS99_DATES in
// public/index.html, public/home.html and tvlive.js so the website and TVs run the deal too).
// Each night has its own ID, so everyone can get one email per game night.
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// date (Winnipeg), opponent, home (true) / away (false), puck drop (Winnipeg time)
const NIGHTS = [
  { date: '2026-12-15', opp: 'Blues', home: false, time: '8 PM' },
];

const ORDER_URL = 'https://wingorestaurants.com/order?store=winnipeg#jets99';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function campaign(n) {
  const [Y, M, D] = n.date.split('-').map(Number);
  const dow = new Date(Date.UTC(Y, M - 1, D)).getUTCDay();
  const day = `${MONTHS[M - 1]} ${D}`;
  const match = `Jets ${n.home ? 'vs' : 'at'} ${n.opp} · Puck drop ${n.time}`;
  const ID = `wpg-jets99-${n.date}`;
  const LABEL = `Jets 99¢ wings: ${n.home ? 'vs' : 'at'} ${n.opp} (${day})`;
  const SUBJECT = `99¢ wings for the Jets game tonight \u{1F3D2}\u{1F499}`;

  function render({ name, unsubUrl }) {
    const first = String(name || '').trim().split(/\s+/)[0];
    const greeting = first ? `Hey ${esc(first)}! \u{1F44B}` : 'Hey, you! \u{1F44B}';
    unsubUrl = esc(unsubUrl);
    // Tuesday is also All You Can Eat night at Dakota St
    const ps = dow === 2
      ? `<b>P.S.</b> Eating in? It's also <b>All You Can Eat Tuesday</b>, 5 to 10 PM. Unlimited wings for $28.99. The record is <b>96 wings</b>. 🏆`
      : `<b>P.S.</b> Can't watch? Our website shows the <b>live Jets score</b> right at the top while the game's on.`;
    return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>99¢ wings for the Jets game</title></head>
<body style="margin:0;padding:0;background:#dfe6f0;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(match)}. 99¢ wings tonight at Dakota St, dine-in or takeout. Pre-order now for puck drop.</div>
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;background:#F4F7FB;">

  <!-- header -->
  <div style="background:#0D0D0D;padding:18px;text-align:center;border-bottom:4px solid #A2AAAD;">
    <h1 style="color:#E8190A;margin:0;letter-spacing:2px;font-size:34px;">WING<span style="color:#fff;">-O</span></h1>
    <p style="color:#A2AAAD;margin:6px 0 0;font-size:12px;letter-spacing:4px;">MORE THAN WINGS · WINNIPEG</p>
  </div>

  <!-- hero -->
  <div style="background:#041E42;background-image:linear-gradient(180deg,#0B4FA8,#041E42);color:#fff;text-align:center;padding:30px 20px 30px;border-bottom:6px solid #C8102E;">
    <p style="margin:0;font-size:13px;letter-spacing:4px;font-weight:bold;color:#A2AAAD;">🏒 JETS GAME NIGHT · ${esc(DAYS[dow].toUpperCase())} ${esc(day.toUpperCase())}</p>
    <p style="margin:12px 0 0;font-size:34px;font-weight:900;line-height:1;letter-spacing:1px;">GO JETS GO!</p>
    <p style="margin:6px 0 0;font-size:96px;font-weight:900;line-height:1;color:#FFE56A;">99¢</p>
    <p style="margin:2px 0 0;font-size:40px;font-weight:900;line-height:1;letter-spacing:6px;">WINGS</p>
    <p style="margin:18px auto 0;display:inline-block;font-size:16px;color:#fff;background:rgba(0,0,0,.35);border:2px solid #A2AAAD;border-radius:10px;padding:8px 16px;">${esc(match)}</p>
  </div>

  <!-- intro -->
  <div style="padding:24px 24px 4px;color:#0D1B2E;font-size:16px;line-height:1.6;">
    <p style="font-size:20px;font-weight:bold;margin:0 0 10px;">${greeting}</p>
    <p style="margin:0;">Jets game tonight, so wings are <b>99¢ each</b> at Dakota St. Eat in with the game on, or <b>pre-order now</b> and pick up right before puck drop. 👇</p>
  </div>

  <!-- the deal -->
  <div style="padding:18px 24px 4px;">
    <table role="presentation" style="width:100%;border-collapse:separate;background:#0B2A57;border:2px solid #FFE56A;border-radius:14px;">
      <tr>
        <td style="padding:16px 6px 16px 16px;width:44px;font-size:34px;line-height:1;vertical-align:middle;">🍗</td>
        <td style="padding:14px 8px;vertical-align:middle;color:#fff;">
          <div style="font-size:19px;font-weight:900;letter-spacing:1px;">99¢ WINGS</div>
          <div style="font-size:14px;color:#DCE6F5;line-height:1.45;margin-top:3px;">Any of our 135+ flavours · min 10 per flavour<br>Dine-in &amp; takeout · Winnipeg only</div>
        </td>
        <td style="padding:14px 16px 14px 4px;text-align:right;vertical-align:middle;white-space:nowrap;">
          <div style="font-size:26px;font-weight:900;color:#FFE56A;line-height:1;">$9.90</div>
          <div style="font-size:12px;color:#DCE6F5;margin-top:4px;">for 10 wings</div>
        </td>
      </tr>
    </table>
  </div>

  <!-- CTA -->
  <div style="padding:20px 24px 4px;text-align:center;">
    <a href="${ORDER_URL}" style="display:inline-block;background:#C8102E;color:#fff;text-decoration:none;font-weight:bold;font-size:18px;padding:16px 34px;border-radius:30px;border-bottom:4px solid #7d0a1c;">PRE-ORDER 99¢ WINGS 🏒</a>
    <p style="font-size:13px;color:#4B5D78;margin:12px 0 0;">Or call <a href="tel:+12042554055" style="color:#4B5D78;font-weight:bold;">204-255-4055</a> and we'll have it ready.</p>
  </div>

  <!-- details -->
  <div style="padding:20px 24px 4px;">
    <table role="presentation" style="width:100%;border-collapse:collapse;font-size:15px;color:#0D1B2E;background:#E3EAF4;border-radius:12px;">
      <tr><td style="padding:12px 14px 6px;width:86px;"><b>📍 Where</b></td><td style="padding:12px 14px 6px 0;">1530 Dakota St, Unit 4001, Winnipeg</td></tr>
      <tr><td style="padding:6px 14px;"><b>🕚 Open</b></td><td style="padding:6px 14px 6px 0;">11 AM to midnight</td></tr>
      <tr><td style="padding:6px 14px 12px;"><b>📞 Call</b></td><td style="padding:6px 14px 12px 0;"><a href="tel:+12042554055" style="color:#C8102E;font-weight:bold;text-decoration:none;">204-255-4055</a></td></tr>
    </table>
  </div>

  <!-- sign off -->
  <div style="padding:22px 24px 8px;color:#0D1B2E;font-size:16px;line-height:1.6;">
    <p style="margin:0;font-weight:bold;">Go Jets Go! See you tonight. 💙</p>
    <p style="margin:16px 0 0;">🔥 <b>The Sauce Boss</b><br><span style="color:#888;font-size:13px;">Wing-O Restaurants · More Than Wings</span></p>
    <p style="margin:18px 0 0;font-size:15px;background:#FFE56A;padding:12px 14px;border-radius:10px;">${ps}</p>
  </div>

  <div style="padding:16px 24px 20px;color:#888;font-size:12px;text-align:center;">You signed up at wingorestaurants.com/winnipeg. <a href="${unsubUrl}" style="color:#888;">Unsubscribe</a></div>
</div>
</body>
</html>`;
  }
  return { ID, LABEL, SUBJECT, render, date: n.date };
}

// Newest night first
const CAMPAIGNS = NIGHTS.slice().sort((a, b) => b.date.localeCompare(a.date)).map(campaign);
module.exports = { CAMPAIGNS, NIGHTS };
