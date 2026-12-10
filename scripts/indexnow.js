#!/usr/bin/env node
// Tells Bing (and other IndexNow search engines: Yandex, Seznam, Naver; Bing feeds
// DuckDuckGo and Yahoo) that pages on wingorestaurants.com are new or changed.
//
//   node scripts/indexnow.js                 -> every URL in the live sitemap
//   node scripts/indexnow.js /poutine /ribs  -> just these pages
//
// The key file public/<KEY>.txt must be live on the site first (IndexNow checks it).
// The key is public by design; it only proves we own the domain.
const HOST = 'wingorestaurants.com';
const KEY = 'b8b2cc132630ac759a3792dd2f300fa2';

async function main() {
  let urls = process.argv.slice(2).map(p => p.startsWith('http') ? p : `https://${HOST}${p.startsWith('/') ? '' : '/'}${p}`);
  if (!urls.length) {
    const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
    urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
  }
  urls = urls.filter(u => new URL(u).hostname === HOST);
  if (!urls.length) throw new Error('No URLs to submit');

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }),
  });
  // 200 = accepted, 202 = accepted (key check pending). 403 = key file not found yet.
  console.log(`IndexNow: ${res.status} ${res.statusText} for ${urls.length} URLs`);
  if (res.status >= 300) { console.log(await res.text()); process.exit(1); }
}

main().catch(e => { console.error(e.message); process.exit(1); });
