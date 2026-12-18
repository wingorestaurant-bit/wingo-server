// ── DAILY DEAL EMAILS (sent from /email-admin through Resend) ─────────
// One email per weekday deal, in the Sauce Boss Times look of marketing/wingo-thursday-email.html.
// They repeat: index.js gives each send its own key for the day (deal-friday-2026-12-19), so the same
// email can go out again next week, and each customer still gets it at most once per day.
// To change a deal, edit its entry below (keep it in step with the deals on the website).

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SITE = 'https://wingorestaurants.com';
const IMG = f => `${SITE}/images/${f}`;

const DEALS = [
  { day: 'Sunday', key: 'sunday', subject: '🍗 Sunday: 89¢ wings, all day', preview: 'Every wing, every flavour, 89 cents each, all day long.',
    kicker: 'SUNDAY FUNDAY', title: ['Wing-O', 'Sunday'], greet: 'Sunday is for football, naps and wings that cost less than a coffee.',
    top: 'EVERY WING, EVERY FLAVOUR', big: '89¢ A WING', line: 'All day Sunday · all 135+ flavours', img: 'email-wings-wide.jpg', cap: 'PICTURED: about $8.90 worth of happiness.', btn: 'ORDER SUNDAY WINGS' },
  { day: 'Monday', key: 'monday', subject: '🥊 Boneless Monday: 2nd order 50% off', preview: 'Buy one order of boneless, get the second 50% off. Mondays are hard.',
    kicker: 'CASE OF THE MONDAYS?', title: ['Boneless', 'Monday'], greet: 'Mondays are hard. Boneless helps. No bones, no problems.',
    top: 'BUY ONE ORDER OF BONELESS', big: '2ND ONE 50% OFF', line: 'Every Monday · all 135+ flavours', img: 'boneless-sauce.jpg', cap: 'PICTURED: the only thing going right this Monday.', btn: 'FIX MY MONDAY' },
  { day: 'Tuesday', key: 'tuesday', subject: '🔥 Tuesday: all-you-can-eat wings, $28.99', preview: 'All you can eat wings, $28.99, 5 to 10 PM. The record is 96 wings.',
    kicker: 'THE RECORD IS 96', title: ['AYCE', 'Tuesday'], greet: 'Bring your appetite and your stretchy pants. We\'re just saying.',
    top: 'ALL YOU CAN EAT WINGS', big: '$28.99', line: 'Every Tuesday · 5–10 PM', img: 'email-wings-wide.jpg', cap: 'PICTURED: round one of about seven.', btn: 'SEE THE DEAL' },
  { day: 'Wednesday', key: 'wednesday', subject: '🍖 Hump day ribs: 2nd order 50% off', preview: 'Buy one order of ribs, get the second 50% off. Hump day, sorted.',
    kicker: 'HUMP DAY, SORTED', title: ['Rib', 'Wednesday'], greet: 'Halfway through the week. Treat yourself, and treat yourself again for half price.',
    top: 'BUY ONE ORDER OF RIBS', big: '2ND ONE 50% OFF', line: 'Every Wednesday · saucy, smoky, fall-off-the-bone', img: 'ribs.jpg', cap: 'PICTURED: order one. Order two was already gone.', btn: 'ORDER RIBS' },
  { day: 'Thursday', key: 'thursday', subject: '🍗 Wing Night: your 2nd order is 50% off', preview: 'Buy one order of wings, get the 2nd 50% off. Every Thursday, all 135+ flavours.',
    kicker: 'EXTRA! EXTRA!', title: ['Wing-O', 'Thursday'], greet: 'Thursday is the best night of the week to bring a friend. Or not. We don\'t judge.',
    top: 'BUY ONE ORDER OF WINGS', big: '2ND ONE 50% OFF', line: 'Every Thursday · all 135+ flavours · dine-in & pickup', img: 'email-wings-wide.jpg', cap: 'PICTURED: wings mid-toss. Order #2 is half price.', btn: 'ORDER TONIGHT' },
  { day: 'Friday', key: 'friday', subject: '🍗 Friday: 27 wings, 3 flavours, $30', preview: '27 wings, 3 flavours, thirty bucks. The weekend starts here.',
    kicker: 'FRIDAY EDITION', title: ['3 for', '$30'], greet: 'The weekend starts here. Three flavours means nobody fights over the last wing. Probably.',
    top: '27 WINGS · 3 FLAVOURS', big: '$30', line: 'Every Friday · pickup & dine-in', img: 'email-wings-wide.jpg', cap: 'PICTURED: three flavours, zero arguments.', btn: 'GRAB THE DEAL' },
  { day: 'Saturday', key: 'saturday', subject: '🍔 Saturday: 2 burgers + fries for $20', preview: 'Two chicken burgers with fries, twenty dollars.',
    kicker: 'SATURDAY SPECIAL', title: ['Burger', 'Saturday'], greet: 'Wings get all the fame. Today the burgers get the spotlight.',
    top: '2 BURGERS + FRIES', big: '$20', line: 'Every Saturday · drinks not included', img: 'burger.jpg', cap: 'PICTURED: one for you, one for "you later."', btn: 'ORDER BURGERS' },
];

function render(d, { name, unsubUrl }) {
  const first = esc(String(name || '').trim().split(/\s+/)[0]) || 'wing fan';
  const utm = `utm_source=email&amp;utm_medium=email&amp;utm_campaign=deal_${d.key}`;
  const order = `${SITE}/order?${utm}`;
  const store = (label, href, addr, telHref, tel, border) => `
        <td class="col" width="33%" valign="top" align="center" style="padding:12px 6px;${border ? 'border-left:1px solid #1A1208;' : ''}font-family:Georgia,serif;font-size:14px;line-height:1.5;color:#1A1208;">
          <div style="font-family:Arial,sans-serif;font-weight:bold;font-size:12px;letter-spacing:3px;color:#e3170a;">${label}</div>
          <a href="${SITE}/${href}" style="color:#1A1208;text-decoration:none;">${addr}</a><br>
          <a href="tel:${telHref}" style="color:#1A1208;">${tel}</a>
        </td>`;
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${esc(d.subject)}</title>
<!--[if mso]><style>table,td,div,p,a{font-family:Georgia,serif !important;}</style><![endif]-->
<style>
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,900;1,700&family=Special+Elite&family=Bebas+Neue&display=swap');
  body{margin:0;padding:0;background:#e9dcc0;}
  a{color:#e3170a;}
  @media (max-width:620px){
    .wrap{width:100% !important;}
    .px{padding-left:20px !important;padding-right:20px !important;}
    .hed{font-size:52px !important;}
    .mast{font-size:34px !important;}
    .big{font-size:46px !important;}
    .col{display:block !important;width:100% !important;border-left:0 !important;border-top:1px solid #1A1208 !important;padding:12px 0 !important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#e9dcc0;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#e9dcc0;">${esc(d.preview)} &#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#e9dcc0;">
<tr><td align="center" style="padding:24px 10px;">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#f2e8d3;border:3px solid #1A1208;">
  <tr><td align="center" style="padding:22px 20px 6px;">
    <a href="${SITE}/?${utm}" target="_blank"><img src="${IMG('wingo-logo-new.png')}" width="110" alt="Wing-O" style="display:block;width:110px;height:auto;border:0;"></a>
  </td></tr>
  <tr><td class="px" style="padding:0 30px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:4px double #1A1208;border-bottom:1px solid #1A1208;">
      <tr>
        <td style="padding:7px 0;font:12px 'Special Elite','Courier New',monospace;color:#1A1208;letter-spacing:1px;">VOL. IV</td>
        <td align="center" style="padding:7px 0;font:12px 'Special Elite','Courier New',monospace;color:#1A1208;letter-spacing:1px;">${d.day.toUpperCase()} EDITION</td>
        <td align="right" style="padding:7px 0;font:12px 'Special Elite','Courier New',monospace;color:#1A1208;letter-spacing:1px;">REGINA &amp; WINNIPEG</td>
      </tr>
    </table>
  </td></tr>
  <tr><td align="center" class="px" style="padding:14px 30px 4px;">
    <div class="mast" style="font-family:'Playfair Display',Georgia,'Times New Roman',serif;font-weight:900;font-size:44px;line-height:1;color:#1A1208;letter-spacing:-1px;">The Sauce Boss Times</div>
    <div style="font-family:'Playfair Display',Georgia,serif;font-style:italic;font-weight:700;font-size:16px;color:#1A1208;padding-top:8px;">&ldquo;All the wings that's fit to sauce.&rdquo;</div>
  </td></tr>
  <tr><td class="px" style="padding:10px 30px 0;"><div style="border-top:1px solid #1A1208;border-bottom:4px double #1A1208;height:4px;line-height:4px;font-size:0;">&nbsp;</div></td></tr>
  <tr><td align="center" class="px" style="padding:26px 30px 6px;">
    <div style="font-family:Arial,Helvetica,sans-serif;font-weight:bold;font-size:13px;letter-spacing:6px;color:#e3170a;">${esc(d.kicker)}</div>
    <div class="hed" style="font-family:'Playfair Display',Georgia,'Times New Roman',serif;font-weight:900;font-size:64px;line-height:1;color:#1A1208;letter-spacing:-1.5px;padding-top:8px;">${esc(d.title[0])} <span style="color:#e3170a;">${esc(d.title[1])}</span></div>
  </td></tr>
  <tr><td class="px" style="padding:12px 40px 4px;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.55;color:#2c1f0f;" align="center">
    Hey ${first}! ${esc(d.greet)}
  </td></tr>
  <tr><td align="center" class="px" style="padding:22px 30px 6px;">
    <a href="${order}" target="_blank"><img src="${IMG(d.img)}" width="540" alt="${esc(d.top.toLowerCase())}" style="display:block;width:100%;max-width:540px;height:auto;border:3px solid #1A1208;"></a>
    <div style="font:12px 'Special Elite','Courier New',monospace;color:#4a3f36;text-align:left;padding-top:6px;">${esc(d.cap)}</div>
  </td></tr>
  <tr><td class="px" style="padding:22px 30px 6px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fffaf0;border:3px dashed #1A1208;">
      <tr><td align="center" style="padding:24px 18px 22px;">
        <div style="font-family:'Bebas Neue',Impact,'Arial Narrow',sans-serif;font-size:30px;letter-spacing:1px;color:#1A1208;line-height:1;">${esc(d.top)}</div>
        <div class="big" style="font-family:'Bebas Neue',Impact,'Arial Narrow',sans-serif;font-size:62px;color:#e3170a;line-height:1;padding-top:6px;">${esc(d.big)}</div>
        <div style="font:14px 'Special Elite','Courier New',monospace;color:#2c1f0f;padding-top:10px;">${esc(d.line)}</div>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:20px auto 0;">
          <tr><td align="center" bgcolor="#e3170a" style="background:#e3170a;border:2px solid #1A1208;box-shadow:4px 4px 0 #1A1208;">
            <a href="${order}" target="_blank" style="display:inline-block;padding:14px 34px;font-family:'Bebas Neue',Impact,Arial,sans-serif;font-size:24px;letter-spacing:3px;color:#ffffff;text-decoration:none;">${esc(d.btn)} &rarr;</a>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </td></tr>
  <tr><td class="px" style="padding:26px 30px 8px;">
    <div style="border-top:4px double #1A1208;font-size:0;line-height:0;">&nbsp;</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>${store('REGINA', 'regina-albert-st', '#3 155 Albert St N', '+16399970553', '639-997-0553', false)}${store('EAST REGINA', 'regina-east', '534 University Park Dr', '+13065222114', '306-522-2114', true)}${store('WINNIPEG', 'winnipeg', '1530 Dakota St, Unit 4001', '+12042554055', '204-255-4055', true)}
      </tr>
    </table>
    <div style="font:12px 'Special Elite','Courier New',monospace;color:#4a3f36;text-align:center;padding-top:6px;">Open late every day &middot; order ahead at wingorestaurants.com</div>
  </td></tr>
  <tr><td class="px" align="center" style="padding:18px 40px 26px;font-family:Georgia,serif;font-size:16px;line-height:1.5;color:#2c1f0f;">
    See you ${esc(d.day)},<br>
    <img src="${IMG('sig-clean.png')}" width="150" alt="The Sauce Boss" style="display:inline-block;width:150px;height:auto;border:0;margin-top:4px;">
  </td></tr>
  <tr><td align="center" style="background:#1A1208;padding:22px 24px;border-top:4px double #ffc23c;font-family:Georgia,serif;font-size:12px;line-height:1.7;color:#d9ccb2;">
    <a href="${order}" style="color:#ffc23c;">Order online</a> &middot;
    <a href="https://www.instagram.com/wingorestaurants" style="color:#ffc23c;">Instagram</a> &middot;
    <a href="${SITE}/?${utm}" style="color:#ffc23c;">wingorestaurants.com</a><br>
    Deal valid ${esc(d.day)}s at Wing-O. Details and store hours at wingorestaurants.com.<br>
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

// Sunday first (index 0 = Sunday, the same as Date.getDay())
const CAMPAIGNS = DEALS.map(d => ({
  ID: `deal-${d.key}`, REPEAT: true,
  LABEL: `${d.day} deal: ${d.top.toLowerCase()}, ${d.big.toLowerCase()} (weekly)`,
  SUBJECT: d.subject,
  render: p => render(d, p),
}));

module.exports = { CAMPAIGNS, DEALS };
