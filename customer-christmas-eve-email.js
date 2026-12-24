// ── CHRISTMAS EVE WING NIGHT EMAIL (Thursday, Dec 24, 2026), sent from /email-admin through Resend ──
// Wing Night falls on Christmas Eve: the Thursday deal plus the holiday hours (public/holiday-hours.js).
// Listed first on /email-admin until the stores close at 10 PM, then it drops off the list.
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SITE = 'https://wingorestaurants.com';
const IMG = f => `${SITE}/images/${f}`;
const UTM = 'utm_source=email&amp;utm_medium=email&amp;utm_campaign=christmas_eve_2026';

const ID = 'christmas-eve-wing-night-2026';
const LABEL = '🎄 Christmas Eve: Wing Night, 2nd order 50% off + holiday hours';
const SUBJECT = '🎄 Tonight: Christmas Eve Wing Night, 2nd order 50% off';
const PREVIEW = 'Buy one order of wings, get the 2nd 50% off. Regina 4 to 10 PM, Winnipeg 1 to 10 PM.';
const UNTIL = new Date('2026-12-24T22:00:00-06:00');

const head = "font-family:'Bebas Neue',Impact,'Arial Narrow',sans-serif;";
const mono = "font-family:'Special Elite','Courier New',monospace;";
const store = (name, hours, href, addr, telHref, tel) => `
        <tr>
          <td valign="top" style="padding:14px 0;border-bottom:1px solid #1A1208;font-family:Georgia,serif;font-size:14px;line-height:1.5;color:#2c1f0f;">
            <a href="${SITE}/${href}?${UTM}" style="color:#1A1208;font-weight:bold;font-size:17px;text-decoration:none;">${name}</a><br>${addr}<br><a href="tel:${telHref}" style="color:#2c1f0f;">${tel}</a>
          </td>
          <td valign="middle" align="right" style="padding:14px 0;border-bottom:1px solid #1A1208;${head}font-size:30px;line-height:1;color:#14532d;white-space:nowrap;">${hours}</td>
        </tr>`;

function render({ name, unsubUrl }) {
  const first = esc(String(name || '').trim().split(/\s+/)[0]) || 'wing fan';
  const order = `${SITE}/order?${UTM}`;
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
  body{margin:0;padding:0;background:#14532d;}
  @media (max-width:620px){
    .wrap{width:100% !important;}
    .px{padding-left:20px !important;padding-right:20px !important;}
    .hed{font-size:50px !important;}
    .big{font-size:52px !important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#14532d;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#14532d;">${esc(PREVIEW)} &#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#14532d" style="background:#14532d;">
<tr><td align="center" style="padding:24px 10px;">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#f2e8d3" style="width:600px;max-width:600px;background:#f2e8d3;border:3px solid #1A1208;">
  <tr><td align="center" style="padding:20px 20px 12px;">
    <a href="${SITE}/?${UTM}" target="_blank"><img src="${IMG('wingo-logo-new.png')}" width="100" alt="Wing-O" style="display:block;width:100px;height:auto;border:0;"></a>
  </td></tr>
  <tr><td>
    <a href="${order}" target="_blank"><img src="${IMG('email-christmas-eve.jpg')}" width="594" alt="A basket of saucy Wing-O wings under Christmas lights" style="display:block;width:100%;max-width:594px;height:auto;border:0;border-top:3px solid #1A1208;border-bottom:3px solid #1A1208;"></a>
  </td></tr>
  <tr><td align="center" class="px" style="padding:28px 30px 4px;">
    <div style="${mono}font-size:14px;color:#14532d;">The Sauce Boss Times &middot; Christmas Eve edition</div>
    <div class="hed" style="font-family:'Playfair Display',Georgia,'Times New Roman',serif;font-weight:900;font-size:62px;line-height:1;color:#1A1208;letter-spacing:-1.5px;padding-top:10px;">Silent night?<br><span style="color:#e3170a;">Wing Night.</span></div>
  </td></tr>
  <tr><td align="center" class="px" style="padding:14px 44px 4px;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.55;color:#2c1f0f;">
    Hey ${first}! Christmas Eve landed on a Thursday this year, so the deal is on. Leave the cookies for Santa. The wings are for you.
  </td></tr>
  <tr><td class="px" style="padding:20px 30px 6px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#fffaf0" style="background:#fffaf0;border:3px solid #14532d;">
      <tr><td align="center" style="padding:24px 18px 24px;">
        <div style="${head}font-size:30px;letter-spacing:1px;color:#1A1208;line-height:1;">BUY ONE ORDER OF WINGS</div>
        <div class="big" style="${head}font-size:66px;color:#e3170a;line-height:1;padding-top:6px;">2ND ONE 50% OFF</div>
        <div style="font-family:Georgia,serif;font-size:16px;color:#2c1f0f;padding-top:10px;">All 135+ flavours, dine-in or pickup.</div>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:20px auto 0;">
          <tr><td align="center" bgcolor="#e3170a" style="background:#e3170a;border:2px solid #1A1208;box-shadow:4px 4px 0 #1A1208;">
            <a href="${order}" target="_blank" style="display:inline-block;padding:14px 32px;${head}font-size:24px;letter-spacing:2px;color:#ffffff;text-decoration:none;">ORDER FOR TONIGHT</a>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </td></tr>
  <tr><td class="px" style="padding:26px 30px 0;">
    <div style="font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:30px;line-height:1.1;color:#1A1208;">Open tonight till 10</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:3px solid #1A1208;margin-top:10px;">${
      store('Albert Street, Regina', '4 &ndash; 10 PM', 'regina-albert-st', '#3 155 Albert St N', '+16399970553', '639-997-0553')}${
      store('East Regina', '4 &ndash; 10 PM', 'regina-east', '534 University Park Dr', '+13065222114', '306-522-2114')}${
      store('Winnipeg', '1 &ndash; 10 PM', 'winnipeg', '1530 Dakota St, Unit 4001', '+12042554055', '204-255-4055')}
    </table>
    <div style="font-family:Georgia,serif;font-size:15px;line-height:1.55;color:#2c1f0f;padding-top:14px;">Same hours on Christmas Day and Boxing Day. Order ahead online and pick your time, so the wings are ready when you walk in.</div>
  </td></tr>
  <tr><td class="px" align="center" style="padding:24px 40px 28px;font-family:Georgia,serif;font-size:17px;line-height:1.5;color:#2c1f0f;">
    Merry Christmas from all of us at Wing-O,<br>
    <img src="${IMG('sig-clean.png')}" width="150" alt="The Sauce Boss" style="display:inline-block;width:150px;height:auto;border:0;margin-top:4px;">
  </td></tr>
  <tr><td align="center" bgcolor="#1A1208" style="background:#1A1208;padding:22px 24px;border-top:4px solid #e3170a;font-family:Georgia,serif;font-size:12px;line-height:1.7;color:#d9ccb2;">
    <a href="${order}" style="color:#ffc23c;">Order online</a> &middot;
    <a href="${SITE}/gift-cards?${UTM}" style="color:#ffc23c;">Last-minute gift cards</a> &middot;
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
