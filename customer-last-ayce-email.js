// ── LAST ALL YOU CAN EAT OF 2026 (Tue Dec 29, 2026), sent from /email-admin through Resend ──
// Matches the Instagram story: 96 tally marks, and a red 97th. Listed first on /email-admin until 9 PM Regina time
// (10 PM in Winnipeg), then it drops off and the regular Tuesday email (deal-emails.js) is back on top on Tuesdays.
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SITE = 'https://wingorestaurants.com';
const IMG = f => `${SITE}/images/${f}`;
const UTM = 'utm_source=email&amp;utm_medium=email&amp;utm_campaign=last_ayce_20261229';

const ID = 'last-ayce-2026-12-29';
const LABEL = '🔥 TODAY: last All You Can Eat of 2026';
const SUBJECT = 'Tonight: the last All You Can Eat of 2026';
const PREVIEW = '$28.99 a person, 5 to 10 PM, dine-in. The record is 96 wings.';
const UNTIL = new Date('2026-12-29T21:00:00-06:00');

const head = "font-family:'Bebas Neue',Impact,'Arial Narrow',sans-serif;";
const mono = "font-family:'Special Elite','Courier New',monospace;";
const score = (who, n, red) => `
          <tr><td style="font-family:Georgia,serif;font-size:19px;line-height:1.2;color:#1A1208;padding:12px 0;border-bottom:1px solid #1A1208;">${who}</td><td align="right" style="${head}font-size:44px;line-height:1;color:${red ? '#e3170a' : '#1A1208'};padding:12px 0 8px;border-bottom:1px solid #1A1208;white-space:nowrap;">${n}</td></tr>`;
const store = (name, href, addr, telHref, tel) => `
        <tr>
          <td valign="top" style="padding:12px 0;border-bottom:1px solid #1A1208;font-family:Georgia,serif;font-size:15px;line-height:1.5;color:#2c1f0f;">
            <a href="${SITE}/${href}?${UTM}" style="color:#1A1208;font-weight:bold;font-size:17px;text-decoration:none;">${name}</a><br>${addr}
          </td>
          <td valign="middle" align="right" style="padding:12px 0;border-bottom:1px solid #1A1208;font-family:Georgia,serif;font-size:16px;white-space:nowrap;"><a href="tel:${telHref}" style="color:#1A1208;">${tel}</a></td>
        </tr>`;

function render({ name, unsubUrl }) {
  const first = esc(String(name || '').trim().split(/\s+/)[0]) || 'wing fan';
  const order = `${SITE}/order?${UTM}#deal`;   // on Tuesdays this opens the All You Can Eat table reservation
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${esc(SUBJECT)}</title>
<!--[if mso]><style>table,td,div,p,a{font-family:Georgia,serif !important;}</style><![endif]-->
<style>
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,900;1,700&family=Special+Elite&family=Bebas+Neue&display=swap');
  body{margin:0;padding:0;background:#3a2415;}
  @media (max-width:620px){
    .wrap{width:100% !important;}
    .px{padding-left:20px !important;padding-right:20px !important;}
    .hed{font-size:44px !important;}
    .big{font-size:104px !important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#3a2415;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#3a2415;">${esc(PREVIEW)} &#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#3a2415" style="background:#3a2415;">
<tr><td align="center" style="padding:24px 10px;">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#f2e8d3" style="width:600px;max-width:600px;background:#f2e8d3;border:3px solid #1A1208;">
  <tr><td align="center" style="padding:20px 20px 12px;">
    <a href="${SITE}/?${UTM}" target="_blank"><img src="${IMG('wingo-logo-new.png')}" width="100" alt="Wing-O" style="display:block;width:100px;height:auto;border:0;"></a>
  </td></tr>
  <tr><td>
    <a href="${order}" target="_blank"><img src="${IMG('email-last-ayce.jpg')}" width="594" alt="Saucy Wing-O wings with a ranch drizzle" style="display:block;width:100%;max-width:594px;height:auto;border:0;border-top:3px solid #1A1208;border-bottom:3px solid #1A1208;"></a>
  </td></tr>
  <tr><td align="center" class="px" style="padding:28px 30px 4px;">
    <div style="${mono}font-size:14px;color:#3a2415;">The Sauce Boss Times &middot; final Tuesday of the year</div>
    <div class="hed" style="font-family:'Playfair Display',Georgia,'Times New Roman',serif;font-weight:900;font-size:60px;line-height:1;color:#1A1208;letter-spacing:-1.5px;padding-top:10px;">The last All You<br>Can Eat <span style="color:#e3170a;">of 2026</span></div>
  </td></tr>
  <tr><td align="center" class="px" style="padding:14px 44px 4px;font-family:Georgia,'Times New Roman',serif;font-size:18px;line-height:1.55;color:#2c1f0f;">
    Hey ${first}! It's tonight, 5 to 10 PM. Unlimited wings, and refills keep coming to your table. The next one is in 2027.
  </td></tr>
  <tr><td align="center" class="px" style="padding:16px 30px 0;">
    <div class="big" style="${head}font-size:120px;color:#e3170a;line-height:.95;">$28.99</div>
    <div style="${head}font-size:32px;color:#1A1208;line-height:1.1;">A PERSON, DINE-IN ONLY</div>
    <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:20px auto 0;">
      <tr><td align="center" bgcolor="#e3170a" style="background:#e3170a;border:2px solid #1A1208;box-shadow:4px 4px 0 #1A1208;">
        <a href="${order}" target="_blank" style="display:inline-block;padding:15px 30px;${head}font-size:26px;letter-spacing:1px;color:#ffffff;text-decoration:none;">SAVE MY TABLE</a>
      </td></tr>
    </table>
    <div style="font-family:Georgia,serif;font-size:15px;line-height:1.5;color:#2c1f0f;padding-top:16px;">Nothing to pay now. Pick a time, then pay at the restaurant.</div>
  </td></tr>
  <tr><td class="px" style="padding:34px 30px 0;">
    <div style="border-top:4px double #1A1208;font-size:0;line-height:0;">&nbsp;</div>
    <div align="center" style="font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:29px;line-height:1.15;color:#1A1208;padding:18px 0 14px;">96 wings. One person.<br><span style="color:#e3170a;">Who's got 97?</span></div>
    <img src="${IMG('email-tally-96.png')}" width="534" alt="96 tally marks for the record, and a red one for number 97" style="display:block;width:100%;max-width:534px;height:auto;border:0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:3px solid #1A1208;margin-top:16px;">${
      score('Regina record', '96')}${score('Winnipeg record', '52')}${score('You, tonight', '?', true)}
    </table>
    <div style="font-family:Georgia,serif;font-size:15px;line-height:1.55;color:#2c1f0f;padding-top:12px;">Start with any of our 135+ flavours. One person per ticket, no sharing.</div>
  </td></tr>
  <tr><td class="px" style="padding:30px 30px 0;">
    <div style="font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:30px;line-height:1.1;color:#1A1208;">Tonight, 5 to 10 PM</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:3px solid #1A1208;margin-top:10px;">${
      store('Albert Street', 'regina-albert-st', '#3 155 Albert St N, Regina', '+16399970553', '639-997-0553')}${
      store('East Regina', 'regina-east', '534 University Park Dr, Regina', '+13065222114', '306-522-2114')}${
      store('Winnipeg', 'winnipeg', '1530 Dakota St, Unit 4001', '+12042554055', '204-255-4055')}
    </table>
  </td></tr>
  <tr><td class="px" align="center" style="padding:24px 40px 28px;font-family:Georgia,serif;font-size:17px;line-height:1.5;color:#2c1f0f;">
    See you tonight. Wear stretchy pants.<br>
    <img src="${IMG('sig-clean.png')}" width="150" alt="The Sauce Boss" style="display:inline-block;width:150px;height:auto;border:0;margin-top:4px;">
  </td></tr>
  <tr><td align="center" bgcolor="#1A1208" style="background:#1A1208;padding:22px 24px;border-top:4px solid #e3170a;font-family:Georgia,serif;font-size:12px;line-height:1.7;color:#d9ccb2;">
    <a href="${order}" style="color:#ffc23c;">Save a table</a> &middot;
    <a href="${SITE}/gift-cards?${UTM}" style="color:#ffc23c;">Gift cards</a> &middot;
    <a href="https://www.instagram.com/wingorestaurants" style="color:#ffc23c;">Instagram</a><br>
    Wing-O Restaurants &middot; #3 155 Albert St N, Regina, SK &middot; wingorestaurants.com<br>
    You're getting this because you ordered from Wing-O or signed up for Wing-O emails.
    <a href="${esc(unsubUrl)}" style="color:#d9ccb2;text-decoration:underline;">Unsubscribe</a>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

module.exports = { ID, LABEL, SUBJECT, render, UNTIL };
