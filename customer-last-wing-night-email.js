// ── LAST WING NIGHT OF 2026 (Thu Dec 31, 2026, New Year's Eve), sent from /email-admin through Resend ──
// Matches the Instagram story. Listed first on /email-admin until 11 PM Regina time, then it drops off and the
// regular Thursday email (deal-emails.js) is back on top on Thursdays.
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SITE = 'https://wingorestaurants.com';
const IMG = f => `${SITE}/images/${f}`;
const UTM = 'utm_source=email&amp;utm_medium=email&amp;utm_campaign=last_wing_night_20261231';

const ID = 'last-wing-night-2026-12-31';
const LABEL = '🎆 TODAY: last Wing Night of 2026';
const SUBJECT = "New Year's Eve wings: 2nd order 50% off";
const PREVIEW = 'The last Wing Night of 2026. 2 orders of wings for $20.99, today only.';
const UNTIL = new Date('2026-12-31T23:00:00-06:00');

const head = "font-family:'Bebas Neue',Impact,'Arial Narrow',sans-serif;";
const mono = "font-family:'Special Elite','Courier New',monospace;";
const serif = "font-family:'Playfair Display',Georgia,'Times New Roman',serif;font-weight:900;";
const half = (img, alt, top, price, red) => `
        <td width="50%" valign="top" align="center" style="padding:0 5px;">
          <img src="${IMG(img)}" width="257" alt="${alt}" style="display:block;width:100%;max-width:264px;height:auto;border:0;">
          <div style="${head}font-size:25px;line-height:1;color:#1A1208;padding-top:12px;">${top}</div>
          <div class="pr" style="${head}font-size:62px;line-height:1;color:${red ? '#e3170a' : '#1A1208'};">${price}</div>
        </td>`;
const store = (name, href, addr, telHref, tel) => `
        <tr>
          <td valign="top" style="padding:12px 0;border-bottom:1px solid #1A1208;font-family:Georgia,serif;font-size:15px;line-height:1.5;color:#2c1f0f;">
            <a href="${SITE}/${href}?${UTM}" style="color:#1A1208;font-weight:bold;font-size:17px;text-decoration:none;">${name}</a><br>${addr}
          </td>
          <td valign="middle" align="right" style="padding:12px 0;border-bottom:1px solid #1A1208;font-family:Georgia,serif;font-size:16px;white-space:nowrap;"><a href="tel:${telHref}" style="color:#1A1208;">${tel}</a></td>
        </tr>`;

function render({ name, unsubUrl }) {
  const first = esc(String(name || '').trim().split(/\s+/)[0]) || 'wing fan';
  const order = `${SITE}/order?${UTM}#deal`;   // on Thursdays this opens the Wing Night deal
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
    .hed{font-size:46px !important;}
    .big{font-size:100px !important;}
    .pr{font-size:54px !important;}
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
    <a href="${order}" target="_blank"><img src="${IMG('email-nye-wings.jpg')}" width="594" alt="Two baskets of saucy Wing-O wings" style="display:block;width:100%;max-width:594px;height:auto;border:0;border-top:3px solid #1A1208;border-bottom:3px solid #1A1208;"></a>
  </td></tr>
  <tr><td align="center" class="px" style="padding:28px 30px 4px;">
    <div style="${mono}font-size:14px;color:#3a2415;">The Sauce Boss Times &middot; New Year's Eve edition</div>
    <div class="hed" style="${serif}font-size:60px;line-height:1;color:#1A1208;letter-spacing:-1.5px;padding-top:10px;">The last Wing<br>Night <span style="color:#e3170a;">of 2026</span></div>
  </td></tr>
  <tr><td align="center" class="px" style="padding:14px 44px 4px;font-family:Georgia,'Times New Roman',serif;font-size:18px;line-height:1.55;color:#2c1f0f;">
    Hey ${first}! Let's make New Year's Eve saucy. Buy one order of wings today and your second one is half price.
  </td></tr>
  <tr><td align="center" class="px" style="padding:16px 30px 0;">
    <div class="big" style="${head}font-size:120px;color:#e3170a;line-height:.95;">50% OFF</div>
    <div style="${head}font-size:32px;color:#1A1208;line-height:1.1;">YOUR 2ND ORDER OF WINGS</div>
    <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:20px auto 0;">
      <tr><td align="center" bgcolor="#e3170a" style="background:#e3170a;border:2px solid #1A1208;box-shadow:4px 4px 0 #1A1208;">
        <a href="${order}" target="_blank" style="display:inline-block;padding:15px 30px;${head}font-size:26px;letter-spacing:1px;color:#ffffff;text-decoration:none;">ORDER MY WINGS</a>
      </td></tr>
    </table>
    <div style="font-family:Georgia,serif;font-size:15px;line-height:1.5;color:#2c1f0f;padding-top:16px;">Today only. Order online for pickup, or come eat with us.</div>
  </td></tr>
  <tr><td class="px" style="padding:34px 30px 0;">
    <div style="border-top:4px double #1A1208;font-size:0;line-height:0;">&nbsp;</div>
    <div align="center" style="${serif}font-size:29px;line-height:1.15;color:#1A1208;padding:18px 0 16px;">One for you.<br><span style="color:#e3170a;">One for you later.</span></div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${
      half('email-nye-order1.jpg', 'A basket of glazed wings', '1ST ORDER', '$13.99')}${
      half('email-nye-order2.jpg', 'A basket of garlic wings', '2ND ORDER', '$7.00', true)}
    </tr></table>
    <div align="center" style="font-family:Georgia,serif;font-size:17px;line-height:1.5;color:#2c1f0f;border-top:1px solid #1A1208;margin-top:14px;padding-top:12px;"><b>2 orders for $20.99</b>, plus tax.</div>
  </td></tr>
  <tr><td class="px" style="padding:32px 30px 0;">
    <div align="center" style="${serif}font-size:29px;line-height:1.15;color:#1A1208;padding-bottom:14px;">Now the hard part: pick two flavours</div>
    <a href="${order}" target="_blank"><img src="${IMG('email-nye-six.jpg')}" width="534" alt="Six different Wing-O wing flavours" style="display:block;width:100%;max-width:534px;height:auto;border:0;"></a>
    <div align="center" style="font-family:Georgia,serif;font-size:16px;line-height:1.55;color:#2c1f0f;padding-top:12px;">Saucy, creamy or dry rub. There are 135+ to choose from.</div>
  </td></tr>
  <tr><td class="px" style="padding:30px 30px 0;">
    <div style="${serif}font-size:30px;line-height:1.1;color:#1A1208;">Come see us today</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:3px solid #1A1208;margin-top:10px;">${
      store('Albert Street', 'regina-albert-st', '#3 155 Albert St N, Regina', '+16399970553', '639-997-0553')}${
      store('East Regina', 'regina-east', '534 University Park Dr, Regina', '+13065222114', '306-522-2114')}${
      store('Winnipeg', 'winnipeg', '1530 Dakota St, Unit 4001', '+12042554055', '204-255-4055')}
    </table>
  </td></tr>
  <tr><td class="px" align="center" style="padding:24px 40px 28px;font-family:Georgia,serif;font-size:17px;line-height:1.5;color:#2c1f0f;">
    We're closed tomorrow, January 1, so get your wings in today.<br>Happy New Year!<br>
    <img src="${IMG('sig-clean.png')}" width="150" alt="The Sauce Boss" style="display:inline-block;width:150px;height:auto;border:0;margin-top:4px;">
  </td></tr>
  <tr><td align="center" bgcolor="#1A1208" style="background:#1A1208;padding:22px 24px;border-top:4px solid #e3170a;font-family:Georgia,serif;font-size:12px;line-height:1.7;color:#d9ccb2;">
    <a href="${order}" style="color:#ffc23c;">Order wings</a> &middot;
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
