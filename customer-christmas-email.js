// ── CHRISTMAS GIFTS EMAIL (gift cards + merch), sent from /email-admin through Resend ─────────
// Same Sauce Boss Times look as the daily deal emails. Listed first on /email-admin until Dec 31,
// when the $10 gift card bonus and the Christmas hoodie price end (see giftcards.js and merch.js).
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SITE = 'https://wingorestaurants.com';
const IMG = f => `${SITE}/images/${f}`;
const UTM = 'utm_source=email&amp;utm_medium=email&amp;utm_campaign=xmas_gifts_2026';

const ID = 'xmas-gifts-2026';
const LABEL = '🎄 Christmas: gift cards ($10 bonus) + merch';
const SUBJECT = '🎁 Last-minute gifts, sorted (+ $10 for you)';
const PREVIEW = 'Gift cards that land on Christmas morning, a $10 bonus card for you, and Sauce Boss hoodies at the Christmas price.';
const UNTIL = new Date('2027-01-01T00:00:00-06:00');   // stop listing it first once the offers end

const btn = (href, label, bg) => `
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:18px auto 0;">
          <tr><td align="center" bgcolor="${bg}" style="background:${bg};border:2px solid #1A1208;box-shadow:4px 4px 0 #1A1208;">
            <a href="${href}" target="_blank" style="display:inline-block;padding:14px 34px;font-family:'Bebas Neue',Impact,Arial,sans-serif;font-size:24px;letter-spacing:3px;color:#ffffff;text-decoration:none;">${label} &rarr;</a>
          </td></tr>
        </table>`;
const item = (img, name, price, was) => `
          <td class="mcol" width="50%" valign="top" style="padding:8px;">
            <a href="${SITE}/merch?${UTM}" target="_blank" style="text-decoration:none;color:#1A1208;">
              <img src="${IMG('merch/' + img)}" width="252" alt="${esc(name)}" style="display:block;width:100%;height:auto;border:2px solid #1A1208;">
              <div style="font-family:Arial,sans-serif;font-weight:bold;font-size:15px;padding-top:8px;color:#1A1208;">${esc(name)}</div>
              <div style="font-family:Arial,sans-serif;font-size:15px;color:#e3170a;font-weight:bold;">${esc(price)}${was ? ` <span style="color:#8a7d6b;font-weight:normal;text-decoration:line-through;">${esc(was)}</span>` : ''}</div>
            </a>
          </td>`;
const store = (label, href, addr, telHref, tel, border) => `
        <td class="col" width="33%" valign="top" align="center" style="padding:12px 6px;${border ? 'border-left:1px solid #1A1208;' : ''}font-family:Georgia,serif;font-size:14px;line-height:1.5;color:#1A1208;">
          <div style="font-family:Arial,sans-serif;font-weight:bold;font-size:12px;letter-spacing:3px;color:#e3170a;">${label}</div>
          <a href="${SITE}/${href}" style="color:#1A1208;text-decoration:none;">${addr}</a><br>
          <a href="tel:${telHref}" style="color:#1A1208;">${tel}</a>
        </td>`;

function render({ name, unsubUrl }) {
  const first = esc(String(name || '').trim().split(/\s+/)[0]) || 'wing fan';
  const gift = `${SITE}/gift-cards?${UTM}`, merch = `${SITE}/merch?${UTM}`;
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
  body{margin:0;padding:0;background:#e9dcc0;}
  a{color:#e3170a;}
  @media (max-width:620px){
    .wrap{width:100% !important;}
    .px{padding-left:18px !important;padding-right:18px !important;}
    .hed{font-size:48px !important;}
    .mast{font-size:34px !important;}
    .big{font-size:44px !important;}
    .col{display:block !important;width:100% !important;border-left:0 !important;border-top:1px solid #1A1208 !important;padding:12px 0 !important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#e9dcc0;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#e9dcc0;">${esc(PREVIEW)} &#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#e9dcc0;">
<tr><td align="center" style="padding:24px 10px;">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#f2e8d3;border:3px solid #1A1208;">
  <tr><td align="center" style="padding:22px 20px 6px;">
    <a href="${SITE}/?${UTM}" target="_blank"><img src="${IMG('wingo-logo-new.png')}" width="110" alt="Wing-O" style="display:block;width:110px;height:auto;border:0;"></a>
  </td></tr>
  <tr><td class="px" style="padding:0 30px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:4px double #1A1208;border-bottom:1px solid #1A1208;">
      <tr>
        <td style="padding:7px 0;font:12px 'Special Elite','Courier New',monospace;color:#1A1208;letter-spacing:1px;">VOL. IV</td>
        <td align="center" style="padding:7px 0;font:12px 'Special Elite','Courier New',monospace;color:#e3170a;letter-spacing:1px;">&#127876; HOLIDAY EDITION</td>
        <td align="right" style="padding:7px 0;font:12px 'Special Elite','Courier New',monospace;color:#1A1208;letter-spacing:1px;">REGINA &amp; WINNIPEG</td>
      </tr>
    </table>
  </td></tr>
  <tr><td align="center" class="px" style="padding:14px 30px 4px;">
    <div class="mast" style="font-family:'Playfair Display',Georgia,'Times New Roman',serif;font-weight:900;font-size:44px;line-height:1;color:#1A1208;letter-spacing:-1px;">The Sauce Boss Times</div>
    <div style="font-family:'Playfair Display',Georgia,serif;font-style:italic;font-weight:700;font-size:16px;color:#1A1208;padding-top:8px;">&ldquo;All the gifts that's fit to sauce.&rdquo;</div>
  </td></tr>
  <tr><td class="px" style="padding:10px 30px 0;"><div style="border-top:1px solid #1A1208;border-bottom:4px double #1A1208;height:4px;line-height:4px;font-size:0;">&nbsp;</div></td></tr>

  <tr><td align="center" class="px" style="padding:26px 30px 6px;">
    <div style="font-family:Arial,Helvetica,sans-serif;font-weight:bold;font-size:13px;letter-spacing:6px;color:#e3170a;">EXTRA! EXTRA!</div>
    <div class="hed" style="font-family:'Playfair Display',Georgia,'Times New Roman',serif;font-weight:900;font-size:60px;line-height:1;color:#1A1208;letter-spacing:-1.5px;padding-top:8px;">Gift list? <span style="color:#e3170a;">Sorted.</span></div>
  </td></tr>
  <tr><td class="px" style="padding:14px 40px 4px;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.55;color:#2c1f0f;" align="center">
    Hey ${first}! Still got a few names on the list with a big &ldquo;???&rdquo; next to them? Here&rsquo;s the fix:
    a Wing-O gift card for the people who&rsquo;d rather eat their present, and Sauce Boss merch for the ones who want to wear it.
  </td></tr>

  <!-- GIFT CARDS -->
  <tr><td align="center" class="px" style="padding:22px 30px 6px;">
    <a href="${gift}" target="_blank"><img src="${IMG('email-giftcard.jpg')}" width="540" alt="Wing-O Holiday Edition gift card" style="display:block;width:100%;max-width:540px;height:auto;border:3px solid #1A1208;"></a>
    <div style="font:12px 'Special Elite','Courier New',monospace;color:#4a3f36;text-align:left;padding-top:6px;">PICTURED: the only gift nobody has ever returned.</div>
  </td></tr>
  <tr><td class="px" style="padding:18px 30px 6px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fffaf0;border:3px dashed #1A1208;">
      <tr><td align="center" style="padding:24px 18px 22px;">
        <div style="font-family:'Bebas Neue',Impact,'Arial Narrow',sans-serif;font-size:30px;letter-spacing:1px;color:#1A1208;line-height:1;">BUY A $50 GIFT CARD, GET A</div>
        <div class="big" style="font-family:'Bebas Neue',Impact,'Arial Narrow',sans-serif;font-size:60px;color:#e3170a;line-height:1;padding-top:6px;">$10 BONUS CARD</div>
        <div style="font-family:'Bebas Neue',Impact,'Arial Narrow',sans-serif;font-size:26px;letter-spacing:1px;color:#1A1208;line-height:1;padding-top:4px;">FOR YOU. EVERY $50.</div>
        <div style="font-family:Georgia,serif;font-size:16px;line-height:1.55;color:#2c1f0f;padding-top:14px;">
          &#127876; We email it to them <b>right now</b>, or on <b>Christmas morning</b>, your pick.<br>
          &#127831; Good at every Wing-O. Never expires. No fees.
        </div>
        ${btn(gift, 'SEND A GIFT CARD', '#e3170a')}
        <div style="font:12px 'Special Elite','Courier New',monospace;color:#4a3f36;padding-top:14px;">Bonus offer ends Dec 31. Your bonus card works Jan 1 &ndash; Mar 31, 2027.</div>
      </td></tr>
    </table>
  </td></tr>

  <!-- MERCH -->
  <tr><td align="center" class="px" style="padding:30px 30px 4px;">
    <div style="font-family:Arial,Helvetica,sans-serif;font-weight:bold;font-size:13px;letter-spacing:6px;color:#e3170a;">ALSO IN THIS ISSUE</div>
    <div style="font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:40px;line-height:1.05;color:#1A1208;padding-top:6px;">Wear the sauce.</div>
    <div style="font-family:Georgia,serif;font-size:16px;line-height:1.5;color:#2c1f0f;padding-top:8px;">Hoodies are <b>$59.99</b> until Dec 31 (usually $64.99).</div>
  </td></tr>
  <tr><td class="px" style="padding:10px 22px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>${item('napkins-white-hoodie.jpg', 'Napkins Are For Quitters hoodie', '$59.99', '$64.99')}${item('sauce_boss-black-tee.jpg', 'Sauce Boss tee', '$34.99')}</tr>
      <tr>${item('acc-beanie.jpg', 'Prairie Raised beanie', '$24.99')}${item('acc-coffee_mug.jpg', 'Honey Dill coffee mug', '$16.99')}</tr>
    </table>
  </td></tr>
  <tr><td align="center" class="px" style="padding:6px 30px 6px;">
    ${btn(merch, 'SHOP THE MERCH', '#1A1208')}
    <div style="font:12px 'Special Elite','Courier New',monospace;color:#4a3f36;padding-top:14px;line-height:1.6;">Printed to order, so it may land after the 25th.<br>Free pickup at Wing-O, or we ship anywhere in Canada.<br>Tip: tuck a gift card in the card for Christmas morning.</div>
  </td></tr>

  <tr><td class="px" style="padding:26px 30px 8px;">
    <div style="border-top:4px double #1A1208;font-size:0;line-height:0;">&nbsp;</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>${store('REGINA', 'regina-albert-st', '#3 155 Albert St N', '+16399970553', '639-997-0553', false)}${store('EAST REGINA', 'regina-east', '534 University Park Dr', '+13065222114', '306-522-2114', true)}${store('WINNIPEG', 'winnipeg', '1530 Dakota St, Unit 4001', '+12042554055', '204-255-4055', true)}
      </tr>
    </table>
  </td></tr>
  <tr><td class="px" align="center" style="padding:18px 40px 26px;font-family:Georgia,serif;font-size:16px;line-height:1.5;color:#2c1f0f;">
    Merry Christmas from all of us,<br>
    <img src="${IMG('sig-clean.png')}" width="150" alt="The Sauce Boss" style="display:inline-block;width:150px;height:auto;border:0;margin-top:4px;">
  </td></tr>
  <tr><td align="center" style="background:#1A1208;padding:22px 24px;border-top:4px double #ffc23c;font-family:Georgia,serif;font-size:12px;line-height:1.7;color:#d9ccb2;">
    <a href="${gift}" style="color:#ffc23c;">Gift cards</a> &middot;
    <a href="${merch}" style="color:#ffc23c;">Merch</a> &middot;
    <a href="${SITE}/order?${UTM}" style="color:#ffc23c;">Order online</a> &middot;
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
