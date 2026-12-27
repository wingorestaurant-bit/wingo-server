// ── SUNDAY 89¢ WINGS, THE RECEIPT EMAIL (Dec 27, 2026), sent from /email-admin through Resend ──
// Matches the Instagram story: the sauce plate, then the bill. Listed first on /email-admin until midnight, then it drops
// off the list and the regular Sunday email (deal-emails.js) is back on top on Sundays.
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SITE = 'https://wingorestaurants.com';
const IMG = f => `${SITE}/images/${f}`;
const UTM = 'utm_source=email&amp;utm_medium=email&amp;utm_campaign=sunday_receipt_20261227';

const ID = 'sunday-receipt-2026-12-27';
const LABEL = '🧾 TODAY: 89¢ wings, the receipt email';
const SUBJECT = '89¢ wings today. Would you share?';
const PREVIEW = '30 wings is $26.70 plus tax. Napkins are on us. You will need them.';
const UNTIL = new Date('2026-12-28T00:00:00-06:00');

const head = "font-family:'Bebas Neue',Impact,'Arial Narrow',sans-serif;";
const mono = "font-family:'Special Elite','Courier New',monospace;";
const bill = (item, price, bold) => `
          <tr><td style="${mono}font-size:${bold ? 20 : 17}px;line-height:1.3;color:#1A1208;padding:6px 0;${bold ? 'font-weight:bold;' : ''}">${item}</td><td align="right" style="${mono}font-size:${bold ? 20 : 17}px;line-height:1.3;color:#1A1208;padding:6px 0;white-space:nowrap;${bold ? 'font-weight:bold;' : ''}">${price}</td></tr>`;
const store = (name, hours, href, addr, telHref, tel) => `
        <tr>
          <td valign="top" style="padding:14px 0;border-bottom:1px solid #1A1208;font-family:Georgia,serif;font-size:14px;line-height:1.5;color:#2c1f0f;">
            <a href="${SITE}/${href}?${UTM}" style="color:#1A1208;font-weight:bold;font-size:17px;text-decoration:none;">${name}</a><br>${addr}<br><a href="tel:${telHref}" style="color:#2c1f0f;">${tel}</a>
          </td>
          <td valign="middle" align="right" style="padding:14px 0;border-bottom:1px solid #1A1208;${head}font-size:30px;line-height:1;color:#3a2415;white-space:nowrap;">${hours}</td>
        </tr>`;

function render({ name, unsubUrl }) {
  const first = esc(String(name || '').trim().split(/\s+/)[0]) || 'wing fan';
  const order = `${SITE}/order?${UTM}#deal`;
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
    .hed{font-size:50px !important;}
    .big{font-size:104px !important;}
    .bill{width:100% !important;}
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
    <a href="${order}" target="_blank"><img src="${IMG('email-89c-plate.jpg')}" width="594" alt="An empty plate with 89 cents written in the leftover wing sauce" style="display:block;width:100%;max-width:594px;height:auto;border:0;border-top:3px solid #1A1208;border-bottom:3px solid #1A1208;"></a>
  </td></tr>
  <tr><td align="center" class="px" style="padding:28px 30px 4px;">
    <div style="${mono}font-size:14px;color:#3a2415;">The Sauce Boss Times &middot; Sunday edition</div>
    <div class="hed" style="font-family:'Playfair Display',Georgia,'Times New Roman',serif;font-weight:900;font-size:62px;line-height:1;color:#1A1208;letter-spacing:-1.5px;padding-top:10px;">Somebody had a<br><span style="color:#e3170a;">good Sunday.</span></div>
  </td></tr>
  <tr><td align="center" class="px" style="padding:14px 44px 4px;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.55;color:#2c1f0f;">
    Hey ${first}! Wings are 89&cent; each today. Every flavour, all day. We found this bill on the messy table.
  </td></tr>
  <tr><td class="px" style="padding:20px 30px 6px;">
    <table role="presentation" align="center" width="430" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" class="bill" style="width:430px;max-width:100%;background:#ffffff;border:1px solid #d8cfba;box-shadow:0 6px 16px rgba(26,18,8,.25);">
      <tr><td style="padding:24px 26px 28px;">
        <div align="center" style="${mono}font-size:16px;line-height:1.5;color:#1A1208;">SUNDAY<br>TABLE: THE MESSY ONE</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:2px dashed #1A1208;border-bottom:2px dashed #1A1208;margin-top:12px;">
          <tr><td colspan="2" style="font-size:0;line-height:0;height:6px;">&nbsp;</td></tr>${
          bill('JUST 10 WINGS', '8.90')}${bill('OK 10 MORE', '8.90')}${bill('10 TO SHARE', '8.90')}${bill('DID NOT SHARE', '0.00')}${bill('NAPKINS x 47', '0.00')}
          <tr><td colspan="2" style="font-size:0;line-height:0;height:6px;">&nbsp;</td></tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;">${bill('30 WINGS', '26.70', 1)}</table>
        <div align="center" class="big" style="${head}font-size:120px;color:#e3170a;line-height:.95;padding-top:16px;">89&cent;</div>
        <div align="center" style="${head}font-size:38px;color:#1A1208;line-height:1;">A WING, ALL DAY</div>
        <div align="center" style="font-family:Georgia,serif;font-size:14px;line-height:1.5;color:#2c1f0f;padding-top:12px;">Minimum 10 per flavour. Plus tax. No delivery on this deal.</div>
        <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:18px auto 0;">
          <tr><td align="center" bgcolor="#e3170a" style="background:#e3170a;border:2px solid #1A1208;box-shadow:4px 4px 0 #1A1208;">
            <a href="${order}" target="_blank" style="display:inline-block;padding:14px 28px;${head}font-size:24px;letter-spacing:1px;color:#ffffff;text-decoration:none;">START MY OWN BILL</a>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </td></tr>
  <tr><td class="px" style="padding:26px 30px 0;">
    <div style="font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:30px;line-height:1.1;color:#1A1208;">Open today till midnight</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:3px solid #1A1208;margin-top:10px;">${
      store('Albert Street', 'Till midnight', 'regina-albert-st', '#3 155 Albert St N', '+16399970553', '639-997-0553')}${
      store('East Regina', 'Till midnight', 'regina-east', '534 University Park Dr', '+13065222114', '306-522-2114')}${
      store('Winnipeg', 'Till midnight', 'winnipeg', '1530 Dakota St, Unit 4001', '+12042554055', '204-255-4055')}
    </table>
    <div style="font-family:Georgia,serif;font-size:15px;line-height:1.55;color:#2c1f0f;padding-top:14px;">Order online and pick your time, so the wings are ready when you walk in.</div>
  </td></tr>
  <tr><td class="px" align="center" style="padding:24px 40px 28px;font-family:Georgia,serif;font-size:17px;line-height:1.5;color:#2c1f0f;">
    See you today. Wear a dark shirt.<br>
    <img src="${IMG('sig-clean.png')}" width="150" alt="The Sauce Boss" style="display:inline-block;width:150px;height:auto;border:0;margin-top:4px;">
  </td></tr>
  <tr><td align="center" bgcolor="#1A1208" style="background:#1A1208;padding:22px 24px;border-top:4px solid #e3170a;font-family:Georgia,serif;font-size:12px;line-height:1.7;color:#d9ccb2;">
    <a href="${order}" style="color:#ffc23c;">Order online</a> &middot;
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
