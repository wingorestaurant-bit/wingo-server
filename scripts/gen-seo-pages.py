#!/usr/bin/env python3
"""Generate Wing-O SEO pages into public/: location pages, guides, /menu, /flavours and llms.txt.

    python3 scripts/gen-seo-pages.py

The menu and flavour lists are read from public/index.html (the MENU and FLAVORS objects), so
re-run this after changing prices or flavours on the ordering page.
"""
import json, html, urllib.parse, os, re, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public')
SITE = 'https://wingorestaurants.com'
UPDATED = '2026-12-03'
# first published (kept when a page is updated)
PUBLISHED = {s: '2026-11-03' for s in ('best-wings-regina', 'best-wing-night-deals-regina', 'late-night-food-regina', 'fried-chicken-regina',
             'best-wings-winnipeg', 'best-wing-night-deals-winnipeg', 'late-night-food-winnipeg', 'fried-chicken-winnipeg')}

ALBERT_HOURS = [
    (['Sunday', 'Monday', 'Tuesday', 'Wednesday'], '11:00', '00:00', 'Sun–Wed', '11 AM – 12 AM'),
    (['Thursday', 'Friday', 'Saturday'], '11:00', '01:00', 'Thu–Sat', '11 AM – 1 AM'),
]
DAILY_HOURS = [
    (['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], '11:00', '00:00', 'Every day', '11 AM – 12 AM'),
]
BEACH_HOURS = [
    (['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], '11:00', '22:00', 'Every day', '11 AM – 10 PM'),
]

LOCS = [
    dict(slug='regina-albert-st', region='SK', city_slug='regina', key='albert-st', short='Albert Street',
         name='Wing-O Albert Street', street='#3 - 155 Albert St N', city='Regina',
         phone='639-997-0553', lat=50.4501, lng=-104.6178, hours=ALBERT_HOURS, delivery=True,
         title='Chicken Wings & Fried Chicken, Albert St N Regina | Wing-O',
         desc='Wing-O Albert Street: crispy chicken wings, boneless wings and fried chicken burgers at 155 Albert St N, Regina. 135+ flavours, open till 1am Thu–Sat.',
         h1='Chicken Wings on Albert Street, Regina',
         area='north-central Regina',
         intro=("Our Albert Street kitchen is where Wing-O started, and it's still where a lot of Regina "
                "comes for wings. You'll find us at <strong>#3 – 155 Albert St N</strong>, a quick drive "
                "from downtown, with pickup, delivery across Regina and late hours: open till 1 AM "
                "Thursday to Saturday."),
         why=[("The original Wing-O", "This is the location that built the 135+ flavour vault — from Honey Garlic to Devil's Kiss."),
              ("Open late", "Open until midnight Sunday to Wednesday and until 1 AM Thursday to Saturday."),
              ("Pickup or delivery", "Order online for pickup in about 20 minutes, or delivery anywhere in Regina for a flat $5.50.")]),
    dict(slug='regina-east', region='SK', city_slug='regina', key='east-regina', short='East Regina',
         name='Wing-O East Regina', street='534 University Park Drive', city='Regina',
         phone='306-522-2114', lat=50.4282, lng=-104.5768, hours=DAILY_HOURS, delivery=True,
         title='Chicken Wings & Fried Chicken in East Regina | Wing-O',
         desc='Wing-O East Regina at 534 University Park Drive: chicken wings, boneless wings, chicken fingers and fried chicken burgers. 135+ flavours, open every day till midnight.',
         h1='Chicken Wings in East Regina',
         area="Regina's east end",
         intro=("Wing-O East brings the full 135+ flavour menu to <strong>534 University Park Drive</strong>, "
                "so the east side of Regina doesn't have to cross the city for proper wings. Grab a "
                "table, order pickup, or get it delivered."),
         why=[("Same 135+ flavours", "Every sauce and dry rub from the Wing-O vault, made fresh to order."),
              ("Open late", "Open every day from 11 AM until midnight."),
              ("Pickup or delivery", "Order online for pickup in about 20 minutes, or delivery anywhere in Regina for a flat $5.50.")]),
    dict(slug='regina-beach', region='SK', city_slug='regina', key='regina-beach', short='Regina Beach',
         name='Wing-O Regina Beach', street='110 Centre St', city='Regina Beach',
         phone='639-997-0553', lat=50.5786, lng=-105.0008, hours=BEACH_HOURS, delivery=False,
         title='Chicken Wings in Regina Beach, SK | Wing-O Centre Street',
         desc='Wing-O Regina Beach at 110 Centre St: crispy chicken wings, boneless wings and fried chicken, 135+ flavours. Open every day 11am–10pm. Order online for pickup.',
         h1='Chicken Wings in Regina Beach',
         area='Regina Beach and Last Mountain Lake',
         season=("Wing-O Regina Beach is a summer location and is closed for the season. "
                 "Our Regina locations on Albert Street and University Park Drive are open year-round."),
         intro=("Heading out to the lake? Wing-O Regina Beach is at <strong>110 Centre St</strong>, serving "
                "the same wings Regina lines up for — perfect for a day at Last Mountain Lake, a cabin "
                "weekend or a night in."),
         why=[("Lake-day wings", "Order ahead online and pick up on your way to the beach or the cabin."),
              ("Open every day", "11 AM to 10 PM, seven days a week."),
              ("Same 135+ flavours", "Every sauce and dry rub from the Wing-O vault, made fresh to order.")]),
    dict(slug='winnipeg', key='winnipeg', short='Winnipeg', region='MB', city_slug='winnipeg',
         name='Wing-O Winnipeg', street='1530 Dakota St, Unit 4001', city='Winnipeg',
         phone='204-255-4055', lat=49.8235, lng=-97.1035, hours=DAILY_HOURS, delivery=True,
         title='Chicken Wings & Fried Chicken in Winnipeg | 1530 Dakota St | Wing-O',
         desc='Wing-O Winnipeg, 1530 Dakota St, Unit 4001: crispy chicken wings, boneless wings and fried chicken burgers in 135+ flavours. St. Vital, open every day till midnight.',
         h1='Chicken Wings in Winnipeg',
         area='St. Vital and south Winnipeg',
         notice=("Now open in St. Vital: every day from 11 AM to midnight. "
                 "Every Thursday is Wing Night: buy an order of wings and get the second 50% off."),
         intro=("Wing-O has landed in Manitoba. Our first Winnipeg location is at <strong>1530 Dakota St, "
                "Unit 4001</strong> in St. Vital, bringing the 135+ flavour wing menu that Regina has been "
                "lining up for since 2024. Pickup, delivery and late nights, same as back home."),
         why=[("135+ flavours", "Every sauce and dry rub from the Wing-O vault, from Honey Dill (a Manitoba must) to Dead Angel with Carolina Reaper."),
              ("Open late", "Open every day from 11 AM until midnight."),
              ("Pickup or delivery", "Order online for pickup in about 20 minutes, or delivery for a flat $5.50.")],
         others_note=("Wing-O started in Regina, Saskatchewan. Visiting? Our Regina locations are open late too."),
         extra='WPG_SIGNUP'),
]

HERE = os.path.dirname(os.path.abspath(__file__))
# Extra blocks for a location page (the Winnipeg email sign-up form and its styles)
EXTRA = {'WPG_SIGNUP': open(os.path.join(HERE, 'winnipeg-signup.html')).read()}
EXTRA_CSS = {'WPG_SIGNUP': open(os.path.join(HERE, 'winnipeg-signup.css')).read()}

CSS = """*{margin:0;padding:0;box-sizing:border-box;}
:root{--black:#0D0D0D;--ink:#1A1208;--paper:#F4EBD7;--paper-dark:#E8DCC1;--paper-line:#C8B89A;--red:#E8190A;--red-deep:#A80F00;--yellow:#F5A800;--font-head:'Oswald',sans-serif;--font-display:'Bebas Neue',sans-serif;--font-serif:'Playfair Display',serif;--font-body:'Inter',sans-serif;}
body{font-family:var(--font-body);background:var(--paper);color:var(--ink);line-height:1.7;}
nav{background:var(--black);padding:1rem 1.5rem;border-bottom:3px double var(--yellow);}
.nav-inner{max-width:1100px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;gap:1rem;}
.nav-inner a{color:white;text-decoration:none;font-family:var(--font-display);font-size:1.4rem;letter-spacing:2px;}
.nav-inner a span{color:var(--red);}
.nav-inner .back{font-family:var(--font-head);font-size:.78rem;letter-spacing:2px;color:#888;text-transform:uppercase;}
.crumbs{max-width:900px;margin:0 auto;padding:.9rem 1.5rem 0;font-family:var(--font-head);font-size:.75rem;letter-spacing:1px;text-transform:uppercase;color:#888;}
.crumbs a{color:#888;text-decoration:none;}.crumbs a:hover{color:var(--red);}
.hero{background:linear-gradient(135deg,#0D0D0D,#1A1208);color:white;padding:3.5rem 1.5rem;text-align:center;border-bottom:3px double var(--yellow);}
.hero h1{font-family:var(--font-display);font-size:clamp(2.3rem,6vw,4.2rem);letter-spacing:3px;line-height:.98;margin-bottom:.5rem;}
.hero h1 span{color:var(--red);}
.hero p{font-family:var(--font-serif);font-style:italic;color:var(--yellow);font-size:1.1rem;max-width:640px;margin:1rem auto 0;}
.hero .btns{display:flex;gap:.75rem;justify-content:center;flex-wrap:wrap;margin-top:1.75rem;}
.btn{display:inline-block;background:var(--red);color:white;padding:.8rem 1.6rem;font-family:var(--font-display);font-size:1.1rem;letter-spacing:2px;text-decoration:none;border-radius:4px;text-transform:uppercase;box-shadow:0 4px 0 var(--red-deep);}
.btn:hover{background:var(--red-deep);}
.btn.ghost{background:transparent;border:2px solid var(--yellow);color:var(--yellow);box-shadow:none;}
.container{max-width:900px;margin:0 auto;padding:2.5rem 1.5rem 3rem;}
.post{background:white;border:1px solid var(--paper-line);border-radius:8px;padding:2rem;margin-bottom:1.5rem;box-shadow:0 4px 12px rgba(0,0,0,.05);}
.post-tag{display:inline-block;background:var(--red);color:white;padding:.3rem .85rem;font-family:var(--font-head);font-size:.7rem;letter-spacing:2px;text-transform:uppercase;border-radius:3px;margin-bottom:.75rem;font-weight:700;}
.post h2{font-family:var(--font-display);font-size:clamp(1.6rem,3.5vw,2.3rem);color:var(--ink);letter-spacing:1.5px;line-height:1.1;margin-bottom:.6rem;}
.post .meta{font-family:var(--font-head);font-size:.78rem;color:#888;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:1rem;}
.post p{margin-bottom:1rem;color:#444;font-size:1rem;line-height:1.7;}
.post p strong{color:var(--ink);}
.post h3{font-family:var(--font-display);font-size:1.4rem;color:var(--ink);letter-spacing:2px;margin:1.5rem 0 .75rem;border-left:4px solid var(--red);padding-left:.85rem;}
.post a{color:var(--red);text-decoration:none;font-weight:600;}
.post a:hover{text-decoration:underline;}
.post a.btn{color:white;}.post a.btn:hover{text-decoration:none;}
ul.bullet{padding-left:1.5rem;margin-bottom:1rem;}
ul.bullet li{padding:4px 0;color:#444;}
.callout{background:var(--paper);border:1px solid var(--paper-line);border-left:4px solid var(--yellow);padding:1rem 1.25rem;border-radius:6px;margin:1.25rem 0;}
.callout .label{font-family:var(--font-head);font-size:.72rem;color:var(--red);letter-spacing:2px;text-transform:uppercase;font-weight:700;margin-bottom:.3rem;}
.info{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:1rem;margin:1rem 0 1.25rem;}
.info .box{background:var(--paper);border:1px solid var(--paper-line);border-radius:6px;padding:1rem 1.15rem;}
.info .label{font-family:var(--font-head);font-size:.72rem;color:var(--red);letter-spacing:2px;text-transform:uppercase;font-weight:700;margin-bottom:.35rem;}
.info .val{color:var(--ink);font-size:1rem;line-height:1.5;}
.info .val a{color:var(--ink);font-weight:700;}
table.hours{border-collapse:collapse;width:100%;}
table.hours td{padding:.2rem 0;color:#333;}table.hours td:last-child{text-align:right;font-weight:600;}
.map{width:100%;aspect-ratio:16/9;min-height:260px;border:0;border-radius:6px;background:var(--paper-dark);}
.why{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:1rem;margin:1rem 0;}
.why div{background:var(--paper);border-radius:6px;padding:1rem;border-top:3px solid var(--red);}
.why b{display:block;font-family:var(--font-head);letter-spacing:1px;text-transform:uppercase;font-size:.9rem;margin-bottom:.25rem;}
.why span{color:#555;font-size:.93rem;}
.menu-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:.5rem 1.25rem;margin:.5rem 0 1rem;}
.menu-list div{display:flex;justify-content:space-between;gap:.75rem;border-bottom:1px dashed var(--paper-line);padding:.35rem 0;color:#333;}
.menu-list div b{white-space:nowrap;color:var(--ink);}
.others{display:flex;gap:.6rem;flex-wrap:wrap;}
.others a{background:var(--paper);border:1px solid var(--paper-line);padding:.5rem .9rem;border-radius:4px;color:var(--ink)!important;font-family:var(--font-head);letter-spacing:1px;text-transform:uppercase;font-size:.85rem;}
.faq-item{background:var(--paper);border:1px solid var(--paper-line);border-radius:6px;padding:.9rem 1.15rem;margin-bottom:.6rem;}
.faq-item .q{font-family:var(--font-head);font-weight:700;color:var(--ink);letter-spacing:.5px;margin-bottom:.3rem;font-size:.98rem;}
.faq-item .a{color:#444;font-size:.94rem;}
footer{background:var(--black);color:#888;padding:2.5rem 1.5rem;text-align:center;font-family:var(--font-head);font-size:.85rem;letter-spacing:1.5px;line-height:2;}
footer a{color:var(--yellow);text-decoration:none;}"""

FOOTER = """<footer>
<div><img src="/images/wingo-logo-wide.png" alt="Wing-O" width="480" height="253" style="height:56px;width:auto;display:block;margin:0 auto .5rem;"></div>
<div>© Wing-O Restaurants · Born in Regina, SK · Now in Winnipeg, MB · More Than Wings</div>
<div><a href="/regina-albert-st">Albert Street</a> · <a href="/regina-east">East Regina</a> · <a href="/regina-beach">Regina Beach</a> · <a href="/winnipeg">Winnipeg</a></div>
<div><a href="/">Order Online</a> · <a href="/menu">Menu</a> · <a href="/flavours">Flavours</a> · <a href="/blog.html">Blog</a> · <a href="/faq.html">FAQ</a> · <a href="/catering.html">Catering</a> · <a href="/merch">Merch</a></div>
</footer>"""

MENU_ITEMS = [('Half order of wings', '$7.99'), ('Full order of wings', '$13.99'),
              ('Boneless wings (half / full)', '$7.99 / $13.99'), ('Chicken fingers (half / full)', '$7.99 / $13.99'),
              ('Korean Fried Chicken burger', '$16.49'), ('The Tough Guy (Carolina Reaper chicken)', '$18.99'),
              ('Combo for 1 (wings, fries, pop)', '$17.45'), ('Combo for 4', '$67.99')]


GA_TAG = """<!-- Google Analytics (GA4), same property as the ordering page -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-X6MRXWNCSQ"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-X6MRXWNCSQ');</script>"""

# Every guide links to every other guide (Google follows these links; the Winnipeg guides had almost none)
GUIDES = [('Regina', [('/best-wings-regina', 'Best wings in Regina'), ('/best-wing-night-deals-regina', 'Wing night deals in Regina'),
                      ('/late-night-food-regina', 'Late night food in Regina'), ('/fried-chicken-regina', 'Fried chicken in Regina')]),
          ('Winnipeg', [('/best-wings-winnipeg', 'Best wings in Winnipeg'), ('/best-wing-night-deals-winnipeg', 'Wing night deals in Winnipeg'),
                        ('/late-night-food-winnipeg', 'Late night food in Winnipeg'), ('/fried-chicken-winnipeg', 'Fried chicken in Winnipeg')]),
          ('Everywhere', [('/all-you-can-eat-wings', 'All-you-can-eat wings (Tuesdays)'), ('/menu', 'Menu & prices'), ('/flavours', 'Every flavour'),
                          ('/gift-cards', 'Gift cards')]),
          ('On the menu', [('/boneless-wings', 'Boneless wings'), ('/chicken-fingers', 'Chicken fingers'), ('/ribs', 'Ribs'), ('/chicken-burgers', 'Fried chicken burgers'),
                           ('/poutine', 'Poutine'), ('/party-platters', 'Party platters'), ('/deep-fried-desserts', 'Deep fried desserts'), ('/lunch-specials', '$10 lunch')]),
          ('Favourite flavours', [('/honey-garlic-wings', 'Honey Garlic wings'), ('/honey-dill-wings', 'Honey Dill wings'), ('/buffalo-wings', 'Buffalo wings'),
                                  ('/garlic-parmesan-wings', 'Garlic Parmesan wings'), ('/dry-rub-wings', 'Dry rub wings'), ('/hot-wings', 'Hot wings & Carolina Reaper')])]


def guides_block(slug):
    rows = ''.join(f'<h3>{e(city)}</h3><div class="others">' + ''.join(f'<a href="{h}">{e(t)}</a>' for h, t in links if h != '/' + slug) + '</div>'
                   for city, links in GUIDES)
    return f'<article class="post"><h2>Wing-O guides</h2>{rows}</article>'


def e(s):
    return html.escape(s, quote=True)


# "Order…" links go straight to the ordering app (/order), not the home page. Store pages pre-pick
# their store (the app reads ?store= and remembers it). Regina Beach is seasonal, so it just opens /order.
ORDER_STORE = {'regina-albert-st': 'albert-st', 'regina-rochdale': 'albert-st', 'moose-jaw': 'albert-st', 'regina-east': 'east-regina', 'winnipeg': 'winnipeg'}


def order_links(slug, html_out):
    store = ORDER_STORE.get(slug) or ('winnipeg' if slug.endswith('-winnipeg') else '')
    url = '/order' + (f'?store={store}' if store else '')
    return re.sub(r'(<a\b[^>]*?)href="/"([^>]*>\s*Order)', lambda m: f'{m.group(1)}href="{url}"{m.group(2)}', html_out)


def page(slug, title, desc, h1_html, hero_p, body, ld, crumbs, btns=None, og_type='website'):
    url = f'{SITE}/{slug}'
    lds = '\n'.join(f'<script type="application/ld+json">\n{json.dumps(x, ensure_ascii=False, indent=1)}\n</script>' for x in ld)
    crumb_html = ' › '.join(f'<a href="{h}">{e(t)}</a>' if h else e(t) for t, h in crumbs)
    btn_html = ''
    if btns:
        btn_html = '<div class="btns">' + ''.join(f'<a class="btn{(" " + c) if c else ""}" href="{h}">{t}</a>' for t, h, c in btns) + '</div>'
    return order_links(slug, f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
{GA_TAG}
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<link rel="icon" type="image/jpeg" href="/images/logo.jpg">
<meta name="theme-color" content="#0D0D0D">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{SITE}/images/logo.jpg">
<meta property="og:url" content="{url}">
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="Wing-O Restaurants">
{lds}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Oswald:wght@400;500;600;700&family=Playfair+Display:wght@700;900&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
{CSS}
</style>
<link rel="stylesheet" href="/times.css?v=1">
</head>
<body>
<nav><div class="nav-inner"><a href="/" aria-label="Wing-O home"><img src="/images/wingo-logo-wide.png" alt="Wing-O — More Than Wings" width="480" height="253" style="height:40px;width:auto;display:block;"></a><a href="/" class="back">Order Online →</a></div></nav>
<section class="hero"><h1>{h1_html}</h1><p>{hero_p}</p>{btn_html}</section>
<div class="crumbs">{crumb_html}</div>
<div class="container">
{body}
{guides_block(slug)}
</div>
{FOOTER}
</body>
</html>
""")


def breadcrumb_ld(items):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": f"{SITE}{p}"} for i, (n, p) in enumerate(items)]}


def restaurant_ld(L):
    return {
        "@context": "https://schema.org", "@type": "Restaurant",
        "@id": f"{SITE}/{L['slug']}#restaurant",
        "name": L['name'], "url": f"{SITE}/{L['slug']}",
        # How people actually search for us (Search Console): Wingo, Wingos, Wing O, Wing Os
        "alternateName": [f"Wingo {L['short']}", f"Wingos {L['short']}", f"Wing O {L['short']}"],
        "image": [f"{SITE}/images/email-wings-wide.jpg", f"{SITE}/images/logo.jpg"], "logo": f"{SITE}/images/logo.jpg",
        "telephone": '+1-' + L['phone'],
        "priceRange": "$$",
        "servesCuisine": ["Chicken Wings", "Fried Chicken", "Chicken Fingers", "Burgers"],
        "menu": f"{SITE}/menu",
        "hasMenu": f"{SITE}/menu",
        "acceptsReservations": False,
        "address": {"@type": "PostalAddress", "streetAddress": L['street'], "addressLocality": L['city'],
                    "addressRegion": L['region'], "addressCountry": "CA"},
        "geo": {"@type": "GeoCoordinates", "latitude": L['lat'], "longitude": L['lng']},
        "hasMap": maps_link(L),
        "openingHoursSpecification": [{"@type": "OpeningHoursSpecification", "dayOfWeek": days, "opens": o, "closes": c}
                                      for days, o, c, _, _ in L['hours']],
        "parentOrganization": {"@type": "Organization", "name": "Wing-O Restaurants", "url": SITE},
    }


def full_addr(L):
    return f"{L['street']}, {L['city']}, {L['region']}"


def maps_link(L):
    return 'https://www.google.com/maps/search/?api=1&query=' + urllib.parse.quote(f"Wing-O {full_addr(L)}")


def location_page(L):
    wpg = L['city_slug'] == 'winnipeg'
    others = [o for o in LOCS if o is not L]
    hours_rows = ''.join(f'<tr><td>{lbl}</td><td>{txt}</td></tr>' for _, _, _, lbl, txt in L['hours'])
    dir_url = 'https://www.google.com/maps/dir/?api=1&destination=' + urllib.parse.quote(full_addr(L))
    embed = 'https://www.google.com/maps?q=' + urllib.parse.quote(f"Wing-O, {full_addr(L)}") + '&output=embed'
    order_line = (('Pickup is ready in about 20 minutes, and delivery is a flat $5.50.' if wpg else
                   'Pickup is ready in about 20 minutes, and we deliver anywhere in Regina for a flat $5.50.')
                  if L['delivery'] else 'Order ahead online and it will be hot and ready when you pull up.')
    menu_rows = ''.join(f'<div><span>{e(n)}</span><b>{p}</b></div>' for n, p in MENU_ITEMS)
    why = ''.join(f'<div><b>{e(t)}</b><span>{e(d)}</span></div>' for t, d in L['why'])
    faqs = [
        (f"Where is Wing-O {L['short']}?", f"Wing-O {L['short']} is at {full_addr(L)}."),
    ] + ([("When is Wing-O Winnipeg open?", L['notice'])] if L.get('notice') else []) + [
        (f"What are Wing-O {L['short']}'s hours?", ' · '.join(f"{lbl}: {txt}" for _, _, _, lbl, txt in L['hours']) + '.' + (' ' + L['season'] if L.get('season') else '')),
        (f"What is the phone number for Wing-O {L['short']}?", f"Call {L['phone']}."),
    ] + ([("Is Wing-O Rochdale still open?", f"No, the Rochdale location has closed. Wing-O {L['short']} at {full_addr(L)} is the closest Wing-O.")] if L['key'] == 'albert-st' else []) + [
        (f"Is this Wingo / Wingos {L['short']}?", f"Yes. Wing-O, Wingo, Wingos or Wing O: however you spell it, it's us. Same 135+ flavours at {full_addr(L)}."),
        ("Does Wing-O sell fried chicken?", "Yes. Along with bone-in and boneless wings, we serve crispy chicken fingers and hand-breaded fried chicken burgers like the Korean Fried Chicken and The Tough Guy."),
        (f"Can I order online from Wing-O {L['short']}?", "Yes — order online at wingorestaurants.com. " + order_line),
    ]
    faq_html = ''.join(f'<div class="faq-item"><div class="q">{e(q)}</div><div class="a">{e(a)}</div></div>' for q, a in faqs)
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage",
              "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}
    season = (f'<div class="callout"><div class="label">Seasonal hours</div>{e(L["season"])}</div>' if L.get('season') else '')
    if L.get('notice'):
        season += f'<div class="callout"><div class="label">Now open</div>{e(L["notice"])}</div>'
    city = 'Winnipeg' if wpg else 'Regina'
    sfx = 'winnipeg' if wpg else 'regina'
    guides = (f'Looking for deals? Read <a href="/best-wing-night-deals-{sfx}">the best wing night deals in {city}</a>, '
              f'<a href="/best-wings-{sfx}">the best wings in {city}</a> or <a href="/fried-chicken-{sfx}">where to get fried chicken in {city}</a>.')
    extra = EXTRA.get(L.get('extra'), '')
    body = f"""<article class="post">
<span class="post-tag">📍 {e(L['short'])}</span>
<h2>Best wings in {e(L['area'])}</h2>
{season}<p>{L['intro']}</p>
<div class="info">
 <div class="box"><div class="label">Address</div><div class="val">{e(L['street'])}<br>{e(L['city'])}, {L['region']}</div></div>
 <div class="box"><div class="label">Phone</div><div class="val"><a href="tel:+1{L['phone'].replace('-', '')}">{L['phone']}</a></div></div>
 <div class="box"><div class="label">Hours</div><div class="val"><table class="hours">{hours_rows}</table></div></div>
</div>
<iframe class="map" src="{embed}" title="Map to Wing-O {e(L['short'])}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
<p style="margin-top:1rem;"><a class="btn" href="/">Order Online</a> &nbsp; <a href="{dir_url}" target="_blank" rel="noopener">Get directions →</a></p>
</article>

<article class="post">
<h2>Why Wing-O {e(L['short'])}</h2>
<div class="why">{why}</div>
</article>

<article class="post">
<h2>Chicken wings, boneless &amp; fried chicken</h2>
<p>Every order of <strong>chicken wings</strong> is cooked to order and tossed in your pick of <strong>135+ sauces and dry rubs</strong> — mild Honey Garlic and Maple BBQ, sticky Tangy Thai, all the way up to Devil's Kiss with Carolina Reaper. Prefer no bones? Our <strong>boneless wings</strong> and <strong>crispy chicken fingers</strong> take every flavour too, and our hand-breaded <strong>fried chicken burgers</strong> are a meal on their own.</p>
<div class="menu-list">{menu_rows}</div>
<p>{order_line} <a href="/menu">See the full menu with prices →</a> · <a href="/flavours">All 135+ flavours →</a></p>
</article>

<article class="post">
<h2>Wing-O {e(L['short'])} FAQ</h2>
{faq_html}
</article>

<article class="post">
<h2>Other Wing-O locations</h2>
<div class="others">{''.join(f'<a href="/{o["slug"]}">{e(o["short"])}</a>' for o in others)}</div>
<p style="margin-top:1rem;">{guides}</p>
{('<p>' + e(L['others_note']) + '</p>') if L.get('others_note') else ''}
</article>
{extra}"""
    ld = [restaurant_ld(L), faq_ld, breadcrumb_ld([('Home', '/'), (L['name'], '/' + L['slug'])])]
    out = page(L['slug'], L['title'], L['desc'], e(L['h1']).replace('Chicken Wings', '<span>Chicken Wings</span>', 1),
                f"{e(full_addr(L))} · {' · '.join(lbl + ' ' + txt for _, _, _, lbl, txt in L['hours'])}",
                body, ld, [('Home', '/'), ('Locations', '/#locations'), (L['short'], None)],
                btns=[('Order Online 🍗', '/', ''), (f"Call {L['phone']}", 'tel:+1' + L['phone'].replace('-', ''), 'ghost')])
    if L.get('extra'):
        out = out.replace('</style>', '\n' + EXTRA_CSS[L['extra']] + '\n</style>', 1)
    return out


def article_ld(slug, headline, desc):
    return {"@context": "https://schema.org", "@type": "BlogPosting", "headline": headline, "description": desc,
            "datePublished": PUBLISHED.get(slug, UPDATED), "dateModified": UPDATED, "mainEntityOfPage": f"{SITE}/{slug}",
            "image": f"{SITE}/images/logo.jpg",
            "author": {"@type": "Organization", "name": "Wing-O Restaurants", "url": SITE},
            "publisher": {"@type": "Organization", "name": "Wing-O Restaurants", "logo": {"@type": "ImageObject", "url": f"{SITE}/images/logo.jpg"}}}


LOC_BLOCK = """<div class="info">
 <div class="box"><div class="label">Albert Street</div><div class="val">#3 – 155 Albert St N, Regina<br><a href="tel:+16399970553">639-997-0553</a><br>Sun–Wed 11 AM–12 AM · Thu–Sat 11 AM–1 AM<br><a href="/regina-albert-st">Location details →</a></div></div>
 <div class="box"><div class="label">East Regina</div><div class="val">534 University Park Drive, Regina<br><a href="tel:+13065222114">306-522-2114</a><br>Every day 11 AM–12 AM<br><a href="/regina-east">Location details →</a></div></div>
 <div class="box"><div class="label">Regina Beach</div><div class="val">110 Centre St, Regina Beach<br><a href="tel:+16399970553">639-997-0553</a><br>Summer: every day 11 AM–10 PM (closed for the season)<br><a href="/regina-beach">Location details →</a></div></div>
</div>"""
WPG_BOX = """<div class="info">
 <div class="box"><div class="label">Winnipeg</div><div class="val">1530 Dakota St, Unit 4001, Winnipeg, MB<br><a href="tel:+12042554055">204-255-4055</a><br>Every day 11 AM–12 AM<br>Now open<br><a href="/winnipeg">Location details →</a></div></div>
</div>"""
# every location, for pages shared by both cities (the menu)
LOC_BLOCK_ALL = LOC_BLOCK[:-len('</div>')] + WPG_BOX[len('<div class="info">\n'):]


def deals_post():
    slug = 'best-wing-night-deals-regina'
    title = 'Best Wing Night Deals in Regina — Every Day of the Week | Wing-O'
    headline = 'The Best Wing Night Deals in Regina (Every Day of the Week)'
    desc = "Regina's wing deals, day by day: 89¢ wing Sunday, all-you-can-eat Tuesday, half-off-the-second-order wing Thursday, the $10 lunch deal and more at Wing-O."
    deals = [
        ('Sunday', '89¢ wings', "89¢ per wing with a minimum of 10. The cheapest way to feed a crowd for the game."),
        ('Monday', 'Boneless, second order 50% off', "Buy an order of boneless wings, get the second 50% off."),
        ('Tuesday', 'All-you-can-eat wings — $28.99', "5 PM to 10 PM, dine-in only. Bring your appetite and work through the flavour vault."),
        ('Wednesday', 'Rib night', "Buy an order of ribs, get the second 50% off."),
        ('Thursday', 'Wing night, second order 50% off', "Buy an order of wings, get the second 50% off — Regina's favourite wing night."),
        ('Friday', '3 orders of wings for $30', "Three full orders, three flavours, one easy Friday."),
        ('Saturday', '2 burgers for $20', "Two burgers — including our crispy fried chicken burgers — each with fries, for $20. Drinks not included."),
    ]
    rows = ''.join(f'<h3>{d} — {e(t)}</h3><p>{e(x)}</p>' for d, t, x in deals)
    faqs = [("What night is wing night in Regina?", "At Wing-O, Thursday is wing night: buy an order of wings and get the second 50% off. Sunday has 89¢ wings (minimum 10) and Tuesday is all-you-can-eat wings for $28.99 (dine-in, 5–10 PM)."),
            ("Where can I get cheap wings in Regina?", "Wing-O's 89¢ wing Sunday (minimum 10) and the $10 lunch deal — wings and small fries, 11 AM to 3:30 PM daily, pickup only — are the best-value wings in Regina."),
            ("Is there all-you-can-eat wings in Regina?", "Yes. Wing-O runs all-you-can-eat wings every Tuesday from 5 PM to 10 PM for $28.99 per person, dine-in only.")]
    faq_html = ''.join(f'<div class="faq-item"><div class="q">{e(q)}</div><div class="a">{e(a)}</div></div>' for q, a in faqs)
    body = f"""<article class="post">
<span class="post-tag">🔥 Deals Guide</span>
<h2>{e(headline)}</h2>
<div class="meta">📅 Updated September 2026 · ⏱️ 4 min read</div>
<p>Wings are better when they're a deal. Here's every weekly <strong>wing night deal in Regina</strong> at Wing-O, so you know exactly which night to go — whether you want <strong>89¢ wings</strong>, <strong>all-you-can-eat wings</strong> or a cheap lunch.</p>
{rows}
<h3>Every day — the $10 lunch deal</h3>
<p>Wings plus small fries, any flavour, for $10. Available 11 AM to 3:30 PM every day, pickup only.</p>
<h3>Late night — 10% off full-price items</h3>
<p>Ordering after 11 PM? Online orders placed between 11 PM and close get 10% off full-price items automatically at checkout (not on daily deals).</p>
<div class="callout"><div class="label">New here?</div>Your first online order gets <strong>15% off full-price items automatically</strong> on orders of $25 or more — no code needed (not on daily deals).</div>
<p>Deals can vary by location, so give your nearest Wing-O a call if you want to double-check before you head over.</p>
<a class="btn" href="/">Order Online</a>
</article>
<article class="post">
<h2>Where to find us</h2>
{LOC_BLOCK}
</article>
<article class="post">
<h2>Wing deal FAQ</h2>
{faq_html}
</article>"""
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage",
              "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}
    ld = [article_ld(slug, headline, desc), faq_ld,
          breadcrumb_ld([('Home', '/'), ('Blog', '/blog.html'), (headline, '/' + slug)])]
    return slug, page(slug, title, desc, 'Wing Night <span>Deals</span> in Regina',
                      'Seven days, seven deals — plus the $10 lunch.', body, ld,
                      [('Home', '/'), ('Blog', '/blog.html'), ('Wing Night Deals', None)], og_type='article')


def closed_page(slug, name, area, near_line, extra_faq, crumb, btn_label):
    """A store that has closed, but people still search for it (Search Console).
    Send them to the closest open store (Albert Street) instead of a dead end."""
    A = next(L for L in LOCS if L['key'] == 'albert-st')
    title = f'Wing-O {name}: Closed — Visit Albert Street, Regina | Wing-O'
    desc = (f"Wing-O {name} has closed. The closest Wing-O is Albert Street at {full_addr(A)}: "
            "same 135+ flavours, open till 1am Thu–Sat.")
    hours = ' · '.join(f"{lbl}: {txt}" for _, _, _, lbl, txt in A['hours'])
    faqs = [
        (f"Is Wing-O {name} still open?", f"No. Wing-O {name} has closed. The closest Wing-O is Albert Street at {full_addr(A)}."),
        (f"Where is the closest Wing-O to {area}?", f"Wing-O Albert Street, {full_addr(A)}. Call {A['phone']}. {hours}."),
        extra_faq,
    ]
    faq_html = ''.join(f'<div class="faq-item"><div class="q">{e(q)}</div><div class="a">{e(a)}</div></div>' for q, a in faqs)
    body = f"""<article class="post">
<span class="post-tag">📍 {e(name)}</span>
<h2>Our {e(area)} store has closed</h2>
<p>Thanks to everyone who came out to <strong>Wing-O {e(name)}</strong> over the months we were open. That location is now closed,
but the wings aren't going anywhere. {near_line}</p>
<div class="info">
 <div class="box"><div class="label">Closest Wing-O</div><div class="val"><a href="/regina-albert-st">Albert Street</a><br>{e(A['street'])}<br>{e(A['city'])}, {A['region']}</div></div>
 <div class="box"><div class="label">Phone</div><div class="val"><a href="tel:+1{A['phone'].replace('-', '')}">{A['phone']}</a></div></div>
 <div class="box"><div class="label">Hours</div><div class="val">{e(hours)}</div></div>
</div>
<p style="margin-top:1rem;"><a class="btn" href="/">Order Online</a> &nbsp; <a href="/regina-albert-st">Albert Street store page →</a></p>
<p>Prefer the east side? <a href="/regina-east">Wing-O East Regina</a> is at 534 University Park Drive. In summer there's also <a href="/regina-beach">Regina Beach</a>.</p>
</article>
<article class="post">
<h2>Questions</h2>
{faq_html}
</article>"""
    ld = [{"@context": "https://schema.org", "@type": "FAQPage",
           "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]},
          breadcrumb_ld([('Home', '/'), ('Locations', '/#locs'), (crumb, '/' + slug)])]
    return slug, page(slug, title, desc, f'Wing-O <span>{e(area)}</span> Has Moved On',
                      f"The {e(area)} store is closed. Your closest Wing-O is Albert Street, {e(full_addr(A))}.", body, ld,
                      [('Home', '/'), ('Locations', '/#locs'), (crumb, None)],
                      btns=[(btn_label, '/', ''), (f"Call {A['phone']}", 'tel:+1' + A['phone'].replace('-', ''), 'ghost')])


def rochdale_page():
    return closed_page('regina-rochdale', 'Rochdale', 'Rochdale',
        "Your closest Wing-O is <strong>Albert Street</strong>, with the same 135+ flavours, the same daily deals and the same late hours.",
        ("Can I still order Wing-O in north-west Regina?", "Yes. Order online at wingorestaurants.com for pickup at Albert Street, or delivery anywhere in Regina for a flat $5.50."),
        'Rochdale (closed)', 'Order from Albert St 🍗')


def moose_jaw_page():
    return closed_page('moose-jaw', 'Moose Jaw', 'Moose Jaw',
        "The closest Wing-O is <strong>Albert Street in Regina</strong>, about 45 minutes east on Highway 1, with the same 135+ flavours and daily deals. "
        "Order ahead online and it'll be hot when you pull in.",
        ("Does Wing-O deliver to Moose Jaw?", "Not right now. Delivery covers Regina only. Order online at wingorestaurants.com for pickup at Albert Street in Regina."),
        'Moose Jaw (closed)', 'Order for pickup in Regina 🍗')

def fried_chicken_post():
    slug = 'fried-chicken-regina'
    title = 'Where to Get Fried Chicken in Regina | Wing-O'
    headline = 'Where to Get Fried Chicken in Regina'
    desc = "Craving fried chicken in Regina? Crispy bone-in wings, boneless wings, chicken fingers and hand-breaded fried chicken burgers at Wing-O — open every day till midnight, and till 1am Thu–Sat on Albert St."
    body = f"""<article class="post">
<span class="post-tag">🍗 Regina Food Guide</span>
<h2>{e(headline)}</h2>
<div class="meta">📅 Updated September 2026 · ⏱️ 4 min read</div>
<p>When a <strong>fried chicken</strong> craving hits in Regina, you want it crispy, hot and fast. At Wing-O, everything chicken is fried to order and finished with your choice of <strong>135+ sauces and dry rubs</strong>. Here's how to get your fix.</p>
<h3>Crispy bone-in chicken wings</h3>
<p>Our signature. Fried until the skin crackles, then tossed in anything from Honey Garlic to Devil's Kiss (Carolina Reaper). A half order is $7.99 and a full order is $13.99.</p>
<h3>Boneless wings</h3>
<p>All the crunch, none of the bones — and every flavour works. Half $7.99, full $13.99.</p>
<h3>Chicken fingers</h3>
<p>Crispy, juicy chicken fingers with your choice of dipping sauce. Half $7.99, full $13.99 — a favourite with kids and anyone who likes to dunk.</p>
<h3>Fried chicken burgers</h3>
<p>Hand-breaded chicken breast on a toasted bun, served with fries and a drink:</p>
<ul class="bullet">
<li><strong>Korean Fried Chicken (KFC)</strong> — scratch-made Korean BBQ sauce, coleslaw and pickles. $16.49</li>
<li><strong>The Tough Guy</strong> — double-crunched and coated in blazing Carolina Reaper sauce. $18.99</li>
<li><strong>The Dillinator</strong> — honey dill sauce and pickle chips. $18.99</li>
<li><strong>The Buffalo Stampede</strong> — house-made buffalo sauce and creamy coleslaw. $18.99</li>
<li><strong>The Sunset Crunch</strong> — sweet heat habanero mango and California ranch. $15.99</li>
</ul>
<h3>Late-night fried chicken in Regina</h3>
<p>Our Regina locations stay open until <strong>midnight every day</strong>, and Albert Street until <strong>1 AM Thursday to Saturday</strong>, so fried chicken after the bar or a late shift is covered. Order online for pickup, or get delivery anywhere in Regina for a flat $5.50.</p>
<div class="callout"><div class="label">Feeding a group?</div>Our combos (from $17.45 for one to $67.99 for four) and <a href="/catering.html">catering packages</a> mix wings, fingers and sides.</div>
<a class="btn" href="/">Order Fried Chicken Online</a>
</article>
<article class="post">
<h2>Where to find us</h2>
{LOC_BLOCK}
<p>Want the cheapest night to go? See <a href="/best-wing-night-deals-regina">Regina's best wing night deals</a>.</p>
</article>"""
    ld = [article_ld(slug, headline, desc),
          breadcrumb_ld([('Home', '/'), ('Blog', '/blog.html'), (headline, '/' + slug)])]
    return slug, page(slug, title, desc, '<span>Fried Chicken</span> in Regina',
                      'Wings, boneless, fingers and fried chicken burgers — fried to order.', body, ld,
                      [('Home', '/'), ('Blog', '/blog.html'), ('Fried Chicken in Regina', None)], og_type='article')


def site_data():
    """MENU, FLAVORS and FLAVOR_HEAT straight from the ordering page, so these pages never drift from it."""
    js = r"""
const fs = require('fs'); const src = fs.readFileSync(process.argv[1], 'utf8');
function grab(name) { const i = src.indexOf('var ' + name + ' = '); if (i < 0) throw new Error('missing ' + name);
  let j = src.indexOf('{', i), d = 0, k = j;
  for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) break; } }
  return eval('(' + src.slice(j, k + 1) + ')'); }
process.stdout.write(JSON.stringify({ MENU: grab('MENU'), FLAVORS: grab('FLAVORS'), HEAT: grab('FLAVOR_HEAT') }));
"""
    out = subprocess.run(['node', '-e', js, os.path.join(OUT, 'index.html')], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


DATA = site_data()
MENU_SECTIONS = [('wings', 'Chicken Wings (bone-in)'), ('boneless', 'Boneless Wings'), ('chickenfingers', 'Chicken Fingers'), ('ribs', 'Ribs'),
                 ('burgers', 'Fried Chicken Burgers'), ('combos', 'Combos'), ('platters', 'Platters'), ('sides', 'Sides & Starters'),
                 ('loaded', 'Poutine & Loaded Fries'), ('salads', 'Salads'), ('midnight', 'Desserts'), ('drinks', 'Refreshers & Lemonades')]
HEAT_WORD = {'🍯': 'Sweet', '🫑': 'Mild', '😐': 'Savoury', '🌶️': 'Medium', '🔥': 'Hot'}
FLAVOUR_BLURB = {
    'Flirty Ones': 'The classics everyone starts with.', 'Second Round': 'House mash-ups of two or three sauces.',
    'Rub It': 'Dry rubs: all the flavour, none of the mess.', 'Have To Do It': 'Creamy, cheesy and garlicky.',
    'Sweet Melodious': 'Sweet and fruity glazes.', 'Illegal Sauces': 'Our secret combos. Only at Wing-O.',
    'BBQ Intimacy': 'Smoky, sticky BBQ every way.', 'Hot As Hell': 'From Mild to Dead Angel (Carolina Reaper).'}


def money(x):
    return f'${x:,.2f}'


def item_price(it):
    if it.get('sizes3'):
        labels = it.get('sizeLabels3') or ['Small', 'Medium', 'Large']
        return ' / '.join(f'{l} {money(p)}' for l, p in zip(labels, [it['price'], it['price2'], it['price3']]))
    if it.get('sizes'):
        labels = it.get('sizeLabels') or ['Small', 'Large']
        return ' / '.join(f'{l} {money(p)}' for l, p in zip(labels, [it['price'], it['price2']]))
    return money(it['price'])


def split_flavour(f):
    m = re.match(r'^(.*?)\s*\((.*)\)$', f)
    return (m.group(1), m.group(2)) if m else (f, '')


def flavour_count():
    return sum(len(v) for v in DATA['FLAVORS'].values())


MENU_CSS_EXTRA = """
.mi{display:flex;justify-content:space-between;gap:1rem;border-bottom:1px dashed var(--paper-line);padding:.6rem 0;}
.mi:last-child{border-bottom:0;}
.mi b{display:block;color:var(--ink);font-size:1.02rem;}
.mi span{display:block;color:#555;font-size:.92rem;line-height:1.5;}
.mi .pr{font-weight:700;color:var(--red);text-align:right;flex:none;max-width:45%;}
.mi .pr span{display:block;color:var(--red);font-size:.92rem;white-space:nowrap;}
.toc{display:flex;flex-wrap:wrap;gap:.45rem;margin-top:.5rem;}
.toc a{background:var(--paper);border:1px solid var(--paper-line);padding:.35rem .7rem;border-radius:4px;font-family:var(--font-head);font-size:.8rem;letter-spacing:1px;text-transform:uppercase;color:var(--ink)!important;}
.fl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:.1rem 1.25rem;}
.fl div{border-bottom:1px dashed var(--paper-line);padding:.45rem 0;}
.fl b{color:var(--ink);}
.fl i{font-style:normal;font-size:.75rem;font-family:var(--font-head);letter-spacing:1px;text-transform:uppercase;color:#fff;border-radius:3px;padding:.05rem .4rem;margin-left:.35rem;vertical-align:middle;}
.fl small{display:block;color:#666;font-size:.86rem;}
.h-Sweet{background:#d6457a;}.h-Mild{background:#4a9b3a;}.h-Savoury{background:#3b82b5;}.h-Medium{background:#d98a00;}.h-Hot{background:var(--red);}
"""


def page_x(*a, **k):
    return page(*a, **k).replace('</style>', MENU_CSS_EXTRA + '</style>', 1)


def menu_page():
    slug = 'menu'
    title = 'Wing-O Menu & Prices: Wings, Burgers, Poutine | Wing-O'
    desc = 'Wing-O menu with prices: bone-in and boneless wings from $7.99, fried chicken burgers, combos, platters, poutine and sides. 135+ flavours. Regina & Winnipeg.'
    secs, ld_secs = '', []
    for key, label in MENU_SECTIONS:
        items = DATA['MENU'].get(key) or []
        if not items:
            continue
        rows = ''.join(f'<div class="mi"><div><b>{e(it["name"])}</b><span>{e(it.get("desc", ""))}</span></div><div class="pr">{"".join(f"<span>{e(x)}</span>" for x in item_price(it).split(" / "))}</div></div>' for it in items)
        secs += f'<article class="post" id="{key}"><h2>{e(label)}</h2>{rows}</article>'
        ld_secs.append({"@type": "MenuSection", "name": label, "hasMenuItem": [
            {"@type": "MenuItem", "name": it['name'], "description": it.get('desc', ''),
             "offers": {"@type": "Offer", "price": f'{it["price"]:.2f}', "priceCurrency": "CAD"}} for it in items]})
    toc = ''.join(f'<a href="#{k}">{e(l)}</a>' for k, l in MENU_SECTIONS if DATA['MENU'].get(k))
    body = f"""<article class="post">
<span class="post-tag">🍗 Full Menu</span>
<h2>Wing-O menu with prices</h2>
<p>Every wing order is tossed in your choice of <strong>135+ sauces and dry rubs</strong> (<a href="/flavours">see every flavour</a>). Prices are the same at every Wing-O in Regina and Winnipeg, in Canadian dollars, before GST and PST. Order online for pickup or delivery ($5.50 flat).</p>
<div class="toc">{toc}</div>
<p style="margin-top:1rem;"><a class="btn" href="/">Order Online</a> &nbsp; <a href="/best-wing-night-deals-regina">This week's deals →</a></p>
</article>
{secs}
<article class="post"><h2>Where to order</h2>{LOC_BLOCK_ALL}</article>"""
    ld = [{"@context": "https://schema.org", "@type": "Menu", "@id": f"{SITE}/menu", "name": "Wing-O Menu", "url": f"{SITE}/menu",
           "inLanguage": "en-CA", "hasMenuSection": ld_secs},
          breadcrumb_ld([('Home', '/'), ('Menu', '/menu')])]
    return slug, page_x(slug, title, desc, 'The Wing-O <span>Menu</span>', 'Wings, boneless, burgers, poutine and more, with prices.',
                        body, ld, [('Home', '/'), ('Menu', None)], btns=[('Order Online 🍗', '/', ''), ('See All Flavours', '/flavours', 'ghost')])


def flavours_page():
    slug = 'flavours'
    n = flavour_count()
    title = f'All {n} Wing-O Wing Flavours: Sauces & Dry Rubs | Wing-O'
    desc = (f"Every Wing-O wing flavour: {n} sauces and dry rubs, from Honey Garlic and Honey Dill to Dead Angel (Carolina Reaper), "
            "with the heat level for each.")
    secs, all_names = '', []
    for group, flavours in DATA['FLAVORS'].items():
        cells = ''
        for f in flavours:
            name, combo = split_flavour(f)
            heat = HEAT_WORD.get(DATA['HEAT'].get(f, ''), '')
            all_names.append(name)
            tag = f'<i class="h-{heat}">{heat}</i>' if heat else ''
            sub = f'<small>{e(combo)}</small>' if combo else ''
            cells += f'<div><b>{e(name)}</b>{tag}{sub}</div>'
        secs += f'<article class="post" id="{re.sub("[^a-z]+", "-", group.lower()).strip("-")}"><h2>{e(group)}</h2><p>{e(FLAVOUR_BLURB.get(group, ""))} ({len(flavours)} flavours)</p><div class="fl">{cells}</div></article>'
    faqs = [("How many wing flavours does Wing-O have?", f"Wing-O's menu lists {n} wing sauces and dry rubs in 8 groups, from mild classics like Honey Garlic to Dead Angel (Carolina Reaper)."),
            ("What is the hottest wing at Wing-O?", "Dead Angel, made with Carolina Reaper, is our hottest sauce. Spicy Mammilla (Caesar + Dead Angel + Ranch) and Devil's Kiss are also very hot."),
            ("What are the most popular Wing-O flavours?", "Honey Garlic, Honey Dill, Buffalo, Salt & Pepper and Lemon Pepper are guest favourites. Ask for the flavour of the week in store."),
            ("Does Wing-O have dry rub wings?", "Yes. The Rub It group has 25+ dry rubs, including Salt & Vinegar, Dill Pickle, Lemon Pepper, Cajun and Montreal Style."),
            ("Can I get two flavours in one order?", "Each order gets one flavour. With two or more orders you can pick a different flavour for each, and our combo sauces (Second Round and Illegal Sauces) mix two or three sauces for you.")]
    faq_html = ''.join(f'<div class="faq-item"><div class="q">{e(q)}</div><div class="a">{e(a)}</div></div>' for q, a in faqs)
    toc = ''.join(f'<a href="#{re.sub("[^a-z]+", "-", g.lower()).strip("-")}">{e(g)}</a>' for g in DATA['FLAVORS'])
    body = f"""<article class="post">
<span class="post-tag">🔥 Flavour Vault</span>
<h2>Every Wing-O wing flavour</h2>
<p>Pick any flavour for <strong>bone-in wings, boneless wings, ribs, chicken fingers or cauliflower wings</strong>. Sauces are made from scratch by our Sauce Boss. Heat levels: <b>Sweet</b>, <b>Mild</b>, <b>Savoury</b>, <b>Medium</b> and <b>Hot</b>.</p>
<div class="toc">{toc}</div>
<p style="margin-top:1rem;"><a class="btn" href="/">Order Online</a> &nbsp; <a href="/menu">Menu &amp; prices →</a></p>
</article>
{secs}
<article class="post"><h2>Flavour FAQ</h2>{faq_html}</article>"""
    ld = [{"@context": "https://schema.org", "@type": "ItemList", "name": "Wing-O wing flavours", "numberOfItems": n,
           "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": x} for i, x in enumerate(all_names)]},
          {"@context": "https://schema.org", "@type": "FAQPage",
           "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]},
          breadcrumb_ld([('Home', '/'), ('Flavours', '/flavours')])]
    return slug, page_x(slug, title, desc, 'Every <span>Flavour</span>', f'{n} sauces &amp; dry rubs, from Honey Garlic to Carolina Reaper.',
                        body, ld, [('Home', '/'), ('Flavours', None)], btns=[('Order Online 🍗', '/', ''), ('Menu & Prices', '/menu', 'ghost')])


def guide(slug, title, desc, headline, h1, hero, tag, sections, faqs, crumb, loc_block=None):
    rows = ''.join(f'<h3>{e(h)}</h3><p>{p}</p>' for h, p in sections)
    faq_html = ''.join(f'<div class="faq-item"><div class="q">{e(q)}</div><div class="a">{e(a)}</div></div>' for q, a in faqs)
    body = f"""<article class="post">
<span class="post-tag">{tag}</span>
<h2>{e(headline)}</h2>
<div class="meta">📅 Updated December 2026</div>
{rows}
<a class="btn" href="/">Order Online</a>
</article>
<article class="post"><h2>Where to find us</h2>{loc_block or LOC_BLOCK}</article>
<article class="post"><h2>FAQ</h2>{faq_html}</article>"""
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage",
              "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}
    ld = [article_ld(slug, headline, desc), faq_ld, breadcrumb_ld([('Home', '/'), ('Blog', '/blog.html'), (headline, '/' + slug)])]
    return slug, page(slug, title, desc, h1, hero, body, ld, [('Home', '/'), ('Blog', '/blog.html'), (crumb, None)], og_type='article')


def best_wings_post():
    """The 'best wings in Regina' guide: long-form, real photos, every flavour by heat, deals, how to order, FAQ."""
    slug = 'best-wings-regina'
    n = flavour_count()
    title = 'Best Wings in Regina: 135+ Flavours & Daily Deals | Wing-O'
    desc = ('The best wings in Regina? Wing-O: 135+ flavours by heat level, bone-in and boneless from $7.99, '
            'a different deal every day and open until midnight, 1 AM Thu–Sat on Albert St.')
    headline = 'Where to Get the Best Chicken Wings in Regina (2026 Guide)'
    wings = [m for m in DATA['MENU'].get('wings', []) if m.get('price')]
    size_rows = ''.join(f'<div><span>{e(m["name"].replace(" — Wings", ""))}</span><b>{money(m["price"])}</b></div>' for m in wings)
    # every flavour, grouped by heat (same source as the ordering page)
    order = ['Sweet', 'Mild', 'Savoury', 'Medium', 'Hot']
    blurb = {'Sweet': 'Sticky, glazed and kid-friendly.', 'Mild': 'Flavour first, barely any burn.',
             'Savoury': 'Tangy, cheesy and pickle-y. No heat.', 'Medium': 'A warm kick that builds.',
             'Hot': 'For the brave. Bring milk.'}
    by_heat = {h: [] for h in order}
    for group, fl in DATA['FLAVORS'].items():
        for f in fl:
            h = HEAT_WORD.get(DATA['HEAT'].get(f, ''), 'Savoury')
            by_heat.setdefault(h, []).append((f, group))
    heat_html = ''
    for h in order:
        items = sorted(by_heat[h], key=lambda x: x[0].lower())
        sub = lambda f, g: split_flavour(f)[1] or ('Dry rub' if g == 'Rub It' else '')
        chips = ''.join(f'<div><b>{e(split_flavour(f)[0])}</b>' + (f'<small>{e(sub(f, g))}</small>' if sub(f, g) else '') + '</div>' for f, g in items)
        heat_html += f'<h3>{h} <i class="h-{h}" style="font-style:normal;font-size:.75rem;color:#fff;padding:.05rem .45rem;border-radius:3px;vertical-align:middle;">{len(items)} flavours</i></h3><p>{blurb[h]}</p><div class="fl">{chips}</div>'
    deals = [('Sunday', '89¢ wings', 'Minimum 10. The cheapest way to feed the game crowd.'),
             ('Monday', 'Boneless: 2nd order 50% off', 'Two orders of boneless, half price on the second.'),
             ('Tuesday', 'All-you-can-eat wings, $28.99', '5 PM to 10 PM, dine-in. The house record is 96 wings.'),
             ('Wednesday', 'Ribs: 2nd order 50% off', 'Tossed in any flavour.'),
             ('Thursday', 'Wing night: 2nd order 50% off', "Buy an order of wings, get the second half price."),
             ('Friday', '3 orders for $30', '27 wings, 3 flavours. Pickup and dine-in.'),
             ('Saturday', '2 burgers for $20', 'Each with fries · drinks not included.'),
             ('Every day', '$10 lunch', 'Wings and small fries, 11 AM to 3:30 PM, pickup.')]
    deal_rows = ''.join(f'<div><span><b>{d}</b> · {e(t)}<small style="display:block;color:#666;">{e(x)}</small></span></div>' for d, t, x in deals)
    picks = [('First time?', 'Honey Garlic', 'The crowd-pleaser. Sweet, sticky, no heat.'),
             ('Prairie classic', 'Honey Dill', 'Sweet, creamy and dill-forward. If you grew up on the prairies, you know.'),
             ('Pickle people', 'Creamy Dill Pickle', 'Tangy and creamy. Weirdly addictive.'),
             ('Classic heat', 'Buffalo', 'Vinegar-bright, medium kick.'),
             ('Something different', 'Honeyaki Harmony', 'House mix of Teriyaki and Honey Garlic. Sticky in the best way.'),
             ('Dare', 'Dead Angel', 'Made with Carolina Reaper. Sign the waiver in your head first.')]
    pick_html = ''.join(f'<div><b>{e(w)}: {e(f)}</b><small>{e(x)}</small></div>' for w, f, x in picks)
    faqs = [
        ('What are the best wings in Regina?', 'Wing-O is a Regina favourite for wings: 135+ flavours, crispy bone-in and boneless wings from $7.99, a deal every day of the week and two Regina locations open until midnight (Albert Street until 1 AM Thursday to Saturday).'),
        ('How many wings are in an order at Wing-O?', 'A full order is 9 wings and a half order is smaller. You can choose a different flavour for each order when you get two or more.'),
        ('How much are wings at Wing-O Regina?', 'A half order is $7.99 and a full order is $13.99, for bone-in or boneless. Sunday wings are 89¢ each (minimum 10), and Friday is 3 orders for $30.'),
        ('What is the hottest wing at Wing-O?', 'Dead Angel, made with Carolina Reaper. Spicy Mammilla (Caesar, Dead Angel and Ranch) and Devil\'s Kiss are close behind.'),
        ('Does Wing-O have dry rubs?', f'Yes. The Rub It list has dry seasonings like Salt & Pepper, Lemon Pepper, Dill Pickle and Cajun, shaken on with no sauce. All {n} sauces and rubs are on the flavours page.'),
        ('Does Wing-O have Honey Dill wings?', 'Yes. Honey Dill is on the menu, along with Creamy Dill Pickle and the Dill Pickle dry rub.'),
        ('Where are Wing-O locations in Regina?', 'Wing-O is at #3 – 155 Albert St N and 534 University Park Drive in Regina, plus a summer location at 110 Centre St in Regina Beach.'),
        ('Is Wing-O open late?', 'Yes. Both Regina locations are open until midnight every day, and Albert Street stays open until 1 AM Thursday to Saturday. Online orders after 11 PM get 10% off full-price items.'),
        ('Does Wing-O deliver in Regina?', 'Yes. Order at wingorestaurants.com for delivery anywhere in Regina for a flat $5.50, or pickup in about 20 minutes.'),
        ('Is there a wing night in Regina?', 'Thursday is wing night at Wing-O: buy an order of wings and get the second 50% off. Tuesday is all-you-can-eat wings for $28.99 (dine-in, 5–10 PM).'),
    ]
    faq_html = ''.join(f'<div class="faq-item"><div class="q">{e(q)}</div><div class="a">{e(a)}</div></div>' for q, a in faqs)
    img = lambda src, alt, cap: (f'<figure style="margin:1.25rem 0;"><img src="/images/{src}" alt="{e(alt)}" loading="lazy" '
                                 f'style="width:100%;height:auto;display:block;border:2px solid #1A1208;"><figcaption style="font-size:.85rem;color:#555;margin-top:.35rem;">{e(cap)}</figcaption></figure>')
    body = f"""<article class="post">
<span class="post-tag">🏆 Regina Food Guide</span>
<h2>{e(headline)}</h2>
<div class="meta">📅 Updated November 2026 · ⏱️ 6 min read</div>
<p>Regina takes wings seriously. Honey Dill is a prairie institution, and everyone has an opinion on crispy versus saucy.
This guide covers what makes a great wing, how to order at Wing-O, every one of our {n} flavours sorted by heat, and the best deal for every day of the week.</p>
{img('email-wings-wide.jpg', 'Crispy Wing-O chicken wings tossed in sauce in Regina', 'Wings fried to order and tossed fresh. Wing-O, Regina.')}
<h3>What makes a great wing</h3>
<p><strong>Crisp first.</strong> Every wing at Wing-O is fried to order, so the skin crackles before it ever meets sauce.
<strong>Sauce second.</strong> Wings are tossed in the bowl right before they go out, so the sauce coats instead of soaking.
<strong>Choice third.</strong> With 135+ flavours, from sweet glazes to dry rubs to Carolina Reaper, there's no such thing as "the usual" unless you want one.</p>
<h3>How to order: sizes and prices</h3>
<p>Bone-in and boneless are the same price. Order two or more and pick a different flavour for each.</p>
<div class="menu-list">{size_rows}<div><span>Boneless (half / full)</span><b>$7.99 / $13.99</b></div></div>
<p>Also tossed in any flavour: ribs, chicken fingers and cauliflower wings. <a href="/menu">Full menu and prices →</a></p>
{img('wings-half.jpg', 'Ranch-dusted Wing-O wings', 'Dry rubs and creamy sauces: two of the 8 flavour families.')}
<h3>Not sure what to get? Start here</h3>
<div class="fl">{pick_html}</div>
<a class="btn" href="/">Order Wings Online</a>
</article>
<article class="post">
<h2>Every flavour, sorted by heat</h2>
<p>All {n} sauces and dry rubs on today's menu, from no heat to "why did I do this". Combos in brackets are our house mixes.
Want the families instead? <a href="/flavours">Browse by flavour family →</a></p>
{heat_html}
</article>
<article class="post">
<h2>The best wing deal for every day of the week</h2>
<div class="menu-list" style="grid-template-columns:1fr;">{deal_rows}</div>
<p><a href="/best-wing-night-deals-regina">More on Regina's wing night deals →</a></p>
{img('wings-flying.jpg', 'Wing-O wings mid-toss above a checkered basket', 'Thursday is wing night: second order 50% off.')}
<h3>Late-night wings in Regina</h3>
<p>Both Regina stores are open until <strong>midnight every day</strong>, and Albert Street until <strong>1 AM Thursday to Saturday</strong>.
Online orders after 11 PM get <strong>10% off full-price items</strong> automatically (not on daily deals). <a href="/late-night-food-regina">Late-night guide →</a></p>
<h3>Pickup, delivery or dine-in</h3>
<p>Order at <a href="/order">wingorestaurants.com</a> for pickup in about 20 minutes, or delivery anywhere in Regina for a flat $5.50.
Feeding a crowd? <a href="/catering.html">Catering trays</a> mix wings, apps and salads.</p>
<a class="btn" href="/">Order Online</a>
</article>
<article class="post"><h2>Where to find us</h2>{LOC_BLOCK}</article>
<article class="post"><h2>FAQ</h2>{faq_html}</article>"""
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage",
              "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]}
    ld = [article_ld(slug, headline, desc), faq_ld,
          breadcrumb_ld([('Home', '/'), ('Blog', '/blog.html'), (headline, '/' + slug)])]
    return slug, page_x(slug, title, desc, 'Best <span>Wings</span> in Regina', 'Crispy, sauced to order, 135+ flavours, open late.',
                        body, ld, [('Home', '/'), ('Blog', '/blog.html'), ('Best Wings in Regina', None)], og_type='article')


def late_night_post():
    return guide('late-night-food-regina', 'Late Night Food in Regina: Wings Open Until 1 AM | Wing-O',
        'Hungry after midnight in Regina? Wing-O is open until midnight every day, and until 1 AM Thu–Sat on Albert St, for wings, burgers and poutine, with 10% off full-price items on online orders after 11 PM.',
        'Late Night Food in Regina: Where to Eat After Midnight', 'Late Night <span>Food</span> in Regina', 'Wings until 1 AM, Thursday to Saturday.', '🌙 Late Night Guide',
        [('Open late, every night', 'Wing-O Albert Street and Wing-O East Regina are open until <strong>midnight every day</strong>, and Albert Street stays open until <strong>1 AM Thursday to Saturday</strong>.'),
         ('What to order after midnight', 'Crispy wings in any of our 135+ flavours, fried chicken burgers, loaded poutine, mozza sticks and deep-fried desserts like deep-fried Oreos and Mars bars. <a href="/menu">Full menu →</a>'),
         ('10% off late-night orders', 'Online orders placed after 11 PM get <strong>10% off full-price items automatically</strong> at checkout (not on daily deals).'),
         ('Pickup or delivery', 'Order at wingorestaurants.com for pickup in about 20 minutes, or delivery anywhere in Regina for a flat $5.50.')],
        [('What food is open late in Regina?', 'Wing-O is open until midnight every day at 155 Albert St N and 534 University Park Drive, and until 1 AM Thursday to Saturday on Albert St, serving wings, burgers and poutine.'),
         ('Is there late-night delivery in Regina?', 'Yes. Wing-O delivers anywhere in Regina until close for a flat $5.50, and online orders after 11 PM get 10% off full-price items.'),
         ('Where can I get wings after midnight in Regina?', 'Wing-O Albert Street (155 Albert St N) is open until 1 AM Thursday, Friday and Saturday.')],
        'Late Night Food in Regina')


# ── Winnipeg guides: written for Winnipeg, not copies of the Regina pages ──
WPG_DEALS = [('Sunday', '89¢ wings', '89¢ a wing, minimum 10 per flavour, up to 3 flavours: 10 wings are $8.90. The cheapest way to feed a Jets game crowd.'),
             ('Monday', 'Boneless wings, second order 50% off', 'Order #1 $13.99, order #2 $7.00: $20.99 for two orders of boneless, two flavours.'),
             ('Tuesday', 'All-you-can-eat wings, $28.99', '5 PM to 10 PM, dine-in only. The Winnipeg record is 52 wings. <a href="/all-you-can-eat-wings">How AYCE works →</a>'),
             ('Wednesday', 'Ribs, second order 50% off', 'Order #1 $13.99, order #2 $7.00: $20.99 for two orders of ribs, tossed in any flavour.'),
             ('Thursday', 'Wing night: second order 50% off', 'Order #1 $13.99, order #2 $7.00: $20.99 for two orders of wings, two flavours.'),
             ('Friday', '3 orders of wings for $30', '27 wings, 3 flavours, $30. Pickup and dine-in.'),
             ('Saturday', '2 burgers for $20', 'Two burgers, including our hand-breaded fried chicken burgers, each with fries. Drinks not included.')]


def wpg_best_wings():
    n = flavour_count()
    return guide('best-wings-winnipeg', 'Best Chicken Wings in Winnipeg: 135+ Flavours | Wing-O',
        'Wing-O at 1530 Dakota St in St. Vital: 135+ wing flavours, crispy bone-in and boneless wings from $7.99, daily deals, open every day until midnight.',
        'Looking for the Best Wings in Winnipeg? Meet Wing-O', 'Best <span>Wings</span> in Winnipeg', 'Regina\'s 135+ flavour wing spot, now on Dakota St.', '🏆 Winnipeg Food Guide',
        [('New in St. Vital', 'Wing-O\'s first Manitoba location is <strong>now open</strong> at <strong>1530 Dakota St, Unit 4001</strong>. If you\'ve searched for saucy wings in Winnipeg and come up short, this is the spot.'),
         ('More flavours than anyone', f'135+ flavours, with {n} sauces and dry rubs on the current menu, all made from scratch. Honey Dill fans: we have it, plus Creamy Dill Pickle and a Honey Dill burger. <a href="/flavours">See every flavour →</a>'),
         ('The wings', 'Crispy <strong>bone-in</strong> and <strong>boneless wings</strong>: half order $7.99, full order $13.99. Order two to five and pick a different flavour for each. Ribs, chicken fingers and cauliflower wings take every flavour too.'),
         ('The deals', '89¢ wing Sunday, all-you-can-eat Tuesday ($28.99, dine-in) and Thursday Wing Night with the second order 50% off. <a href="/best-wing-night-deals-winnipeg">All Winnipeg deals →</a>'),
         ('Open late', 'Open every day until <strong>midnight</strong>, with pickup and delivery.'),
         ('What to order on your first visit', 'Start with a <strong>full order of wings</strong> ($13.99) in Honey Garlic or Honey Dill. Two of you? <strong>Two orders</strong> are $25.99 with a different flavour on each. Not a wing person? <strong>The Dillinator</strong> is a crispy chicken burger with honey dill sauce, pickle chips and Swiss ($18.99 with fries and a drink).'),
         ('How hot can you go?', f'The {n} flavours run from no heat at all to the Hot As Hell list. The top of the scale is <strong>Dead Angel</strong>, made with Carolina Reaper. Feeling brave? Take on the <a href="/order#lord-of-flames">Lord of Flames challenge</a>: $18.99, and free if you finish.'),
         ('All-you-can-eat Tuesdays', 'Every Tuesday from 5 PM to 10 PM, all-you-can-eat wings are $28.99 (dine-in). The Winnipeg record so far is <strong>52 wings</strong>. <a href="/all-you-can-eat-wings">How AYCE works →</a>'),
         ('Game nights and big groups', 'Watching the Jets with the crew? The <strong>Too Much Platter</strong> is 4 orders of wings or ribs with 2 curly fries ($56.99), and the <strong>Combo for 4</strong> ($67.99) adds large fries, gravy, Caesar salad and a 2L pop. <a href="/catering.html">Catering →</a>'),
         ('In St. Vital, close to south Winnipeg', 'We\'re at 1530 Dakota St in St. Vital, a short drive from nearby neighbourhoods like Meadowood, Dakota Crossing, Southdale, Royalwood and Island Lakes. Order ahead online and it\'s ready when you get here.'),
         ('Free wings for regulars', 'Join <strong>Saucy Stamps</strong>, our free loyalty card: every order earns a stamp, and 10 stamps get you a free half order of wings.')],
        [('Where can I get good wings in Winnipeg?', 'Wing-O at 1530 Dakota St, Unit 4001 (St. Vital) has 135+ wing flavours, bone-in and boneless wings from $7.99, and stays open until midnight every day.'),
         ('When is Wing-O Winnipeg open?', 'Every day from 11 AM to midnight.'),
         ('How much are wings at Wing-O Winnipeg?', 'A half order is $7.99 and a full order is $13.99, bone-in or boneless. Same prices as our Regina locations.'),
         ('What is the phone number for Wing-O Winnipeg?', 'Call 204-255-4055.'),
         ('Where is Wing-O in Winnipeg?', 'At 1530 Dakota St, Unit 4001, in St. Vital.'),
         ('Does Wing-O Winnipeg have Honey Dill wings?', 'Yes. Honey Dill is on the menu, plus Creamy Dill Pickle, the Dill Pickle dry rub and The Dillinator burger with honey dill sauce.'),
         ('What is the hottest wing at Wing-O Winnipeg?', 'Dead Angel, made with Carolina Reaper.'),
         ('Is there all-you-can-eat wings in Winnipeg?', 'Yes. Every Tuesday from 5 PM to 10 PM for $28.99, dine-in only, at 1530 Dakota St.')],
        'Best Wings in Winnipeg', loc_block=WPG_BOX)


def wpg_deals():
    rows = [(d + ' — ' + t, x) for d, t, x in WPG_DEALS] + [
        ('Every day — the $10 lunch', 'Wings plus small fries, any flavour, for $10. 11 AM to 3:30 PM, pickup only.'),
        ('After 11 PM — 10% off full-price items', 'Online orders placed after 11 PM get 10% off full-price items automatically (not on daily deals).'),
        ('First online order — 15% off full-price items', 'Your first order at wingorestaurants.com gets 15% off full-price items automatically on orders of $25 or more.')]
    return guide('best-wing-night-deals-winnipeg', 'Wing Night Deals in Winnipeg: 89¢ Wings, AYCE Tuesday & More | Wing-O',
        'Wing-O deals in Winnipeg, day by day: 89¢ wing Sunday, all-you-can-eat Tuesday, Thursday wing night and the $10 lunch at 1530 Dakota St.',
        'Wing Night Deals in Winnipeg, Every Day of the Week', 'Wing Night <span>Deals</span> in Winnipeg', 'Seven days, seven deals at 1530 Dakota St.', '💸 Winnipeg Deals Guide',
        rows,
        [('What night is wing night in Winnipeg at Wing-O?', 'Thursday: buy an order of wings and get the second 50% off. Sunday is 89¢ wings (minimum 10) and Tuesday is all-you-can-eat wings for $28.99, dine-in, 5–10 PM.'),
         ('Where can I get cheap wings in Winnipeg?', 'Wing-O at 1530 Dakota St: 89¢ wings on Sunday (minimum 10) and the $10 lunch (wings and small fries), 11 AM to 3:30 PM daily, pickup.'),
         ('Is there all-you-can-eat wings in Winnipeg?', 'Yes. Wing-O Winnipeg runs all-you-can-eat wings every Tuesday from 5 PM to 10 PM for $28.99, dine-in only. The Winnipeg record is 52 wings.'),
         ('How much is Thursday wing night at Wing-O Winnipeg?', '$13.99 for the first order of wings and $7.00 for the second: $20.99 for two orders, with a different flavour on each.'),
         ('Where can I get cheap wings on Sunday in Winnipeg?', 'Wing-O at 1530 Dakota St: 89¢ wings every Sunday, minimum 10 per flavour, so 10 wings are $8.90.')],
        'Wing Night Deals in Winnipeg', loc_block=WPG_BOX)


def wpg_late_night():
    return guide('late-night-food-winnipeg', 'Late Night Food in Winnipeg: Wings Until Midnight on Dakota St | Wing-O',
        'Hungry after midnight in Winnipeg? Wing-O at 1530 Dakota St is open every day until midnight for wings, fried chicken burgers and poutine.',
        'Late Night Food in Winnipeg: Wings Until Midnight', 'Late Night <span>Food</span> in Winnipeg', 'St. Vital wings until midnight, every day.', '🌙 Winnipeg Late Night Guide',
        [('Open until midnight', 'Wing-O Winnipeg at <strong>1530 Dakota St, Unit 4001</strong> is open <strong>every day from 11 AM to midnight</strong>.'),
         ('What to order late', 'Wings in any of our 135+ flavours, fried chicken burgers, loaded poutine, mozza sticks and deep-fried Oreos and Mars bars. <a href="/menu">Full menu →</a>'),
         ('10% off late-night orders', 'Online orders placed after 11 PM get <strong>10% off full-price items automatically</strong> (not on daily deals).'),
         ('Pickup or delivery', 'Order at wingorestaurants.com for pickup in about 20 minutes, or delivery for a flat $5.50.'),
         ('Late-night deals', 'Pair the late hours with the deal of the day: Thursday is wing night (second order 50% off), Friday is 3 orders of wings for $30 and Saturday is 2 burgers with fries for $20. <a href="/best-wing-night-deals-winnipeg">All Winnipeg deals →</a>'),
         ('Something sweet late', 'Deep-fried Oreos (from 99¢), deep-fried cookie dough ($3.50) and deep-fried Mars bars.'),
         ('Every night', 'We\'re open until <strong>midnight</strong> seven nights a week. Order ahead online so it\'s hot when you pull up.')],
        [('What food is open late in Winnipeg?', 'Wing-O at 1530 Dakota St is open every day until midnight, serving wings, burgers and poutine.'),
         ('Where can I get wings at 11 PM in Winnipeg?', 'Wing-O Winnipeg on Dakota St is open until midnight every day.'),
         ('Is there late-night delivery in Winnipeg?', 'Yes. Order at wingorestaurants.com for delivery for a flat $5.50, and online orders after 11 PM get 10% off full-price items.'),
         ('What is open late in St. Vital?', 'Wing-O at 1530 Dakota St: wings, fried chicken burgers and poutine until midnight every day.')],
        'Late Night Food in Winnipeg', loc_block=WPG_BOX)


def wpg_fried_chicken():
    return guide('fried-chicken-winnipeg', 'Fried Chicken in Winnipeg: Wings, Fingers & Chicken Burgers | Wing-O',
        'Fried chicken in Winnipeg at Wing-O, 1530 Dakota St: crispy wings, chicken fingers and hand-breaded chicken burgers like The Tough Guy and the Korean Fried Chicken.',
        'Fried Chicken in Winnipeg: What to Order at Wing-O', '<span>Fried Chicken</span> in Winnipeg', 'Fried to order on Dakota St.', '🍗 Winnipeg Food Guide',
        [('Fried chicken burgers', 'Hand-breaded chicken breast on a toasted bun with fries and a drink: the <strong>Korean Fried Chicken</strong> ($16.49), <strong>The Tough Guy</strong> in Carolina Reaper sauce ($18.99), <strong>The Dillinator</strong> with honey dill ($18.99), <strong>The Buffalo Stampede</strong> ($18.99) and <strong>The Sunset Crunch</strong> ($15.99).'),
         ('Wings and boneless', 'Crispy bone-in and boneless wings in 135+ flavours. Half order $7.99, full $13.99.'),
         ('Chicken fingers', 'Crispy chicken fingers with your choice of dip, $7.99 half or $13.99 full. A safe bet for kids.'),
         ('Feeding a group', 'Combos run from $17.45 for one to $67.99 for four, and platters mix wings, fingers and sides. <a href="/catering.html">Catering →</a>'),
         ('The Korean Fried Chicken', 'A 6 oz hand-breaded chicken breast in scratch-made Korean BBQ sauce, with crunchy coleslaw and tangy pickles. $16.49 with fries and a drink.'),
         ('For the brave: The Tough Guy', 'A crispy 6 oz chicken breast, double-crunched and coated in our blazing Carolina Reaper sauce, with pickles, tomatoes, red onions, romaine and melted Swiss. $18.99 with fries and a drink.'),
         ('The Manitoba favourite: The Dillinator', 'Double-crunched chicken with honey dill sauce, crunchy pickle chips, romaine and melted Swiss. $18.99 with fries and a drink.'),
         ('Saturday: 2 burgers for $20', 'Every Saturday, two burgers with fries are $20 (drinks not included). <a href="/best-wing-night-deals-winnipeg">All Winnipeg deals →</a>'),
         ('Not eating chicken?', 'Cauliflower wings take every one of our flavours ($12.99), and saucy ribs are $7.99 for a half order.')],
        [('Where can I get fried chicken burgers in Winnipeg?', 'Wing-O at 1530 Dakota St, Unit 4001 serves five hand-breaded fried chicken burgers, from $15.99, with fries and a drink.'),
         ('Does Wing-O Winnipeg deliver?', 'Yes. Order at wingorestaurants.com for delivery for a flat $5.50, or pickup in about 20 minutes.'),
         ('What is the best fried chicken burger at Wing-O?', 'It depends on your heat level: The Dillinator (honey dill) for a prairie classic, The Tough Guy (Carolina Reaper) for the brave, and the Korean Fried Chicken for sweet and savoury.'),
         ('Where can I get fried chicken in St. Vital?', 'Wing-O at 1530 Dakota St, Unit 4001: wings, boneless wings, chicken fingers and five fried chicken burgers, open every day until midnight.')],
        'Fried Chicken in Winnipeg', loc_block=WPG_BOX)


def ayce_page():
    return guide('all-you-can-eat-wings', 'All You Can Eat Wings in Regina & Winnipeg: $28.99 Tuesdays | Wing-O',
        'All-you-can-eat wings every Tuesday, 5–10 PM, $28.99 at Wing-O in Regina and Winnipeg. Unlimited wings in 135+ flavours, dine-in. Records: 96 wings (Regina), 52 (Winnipeg).',
        'All-You-Can-Eat Wings Every Tuesday: How It Works', 'All You Can Eat <span>Wings</span>', 'Tuesdays, 5–10 PM. $28.99. Unlimited wings.', '🍗 Tuesday Deal',
        [('When and how much', 'Every <strong>Tuesday from 5 PM to 10 PM</strong>, all-you-can-eat wings are <strong>$28.99 per person</strong>, dine-in only.'),
         ('How it works', 'Pick your starting flavour from our 135+ sauces and dry rubs, and refills come to your table as you go. One person per ticket, no sharing.'),
         ('The records to beat', 'The Regina record is <strong>96 wings</strong>. The Winnipeg record is <strong>52 wings</strong>. Think you can beat them?'),
         ('Where', 'All-you-can-eat Tuesday runs at Wing-O in Regina and at 1530 Dakota St in Winnipeg (St. Vital).'),
         ('Coming with a group?', 'Reserve your all-you-can-eat spot on our website on Tuesdays, and we\'ll have your table ready.'),
         ('Not a Tuesday?', 'Sunday is 89¢ wings, Thursday is wing night (second order 50% off) and Friday is 3 orders for $30. <a href="/best-wing-night-deals-regina">Regina deals →</a> · <a href="/best-wing-night-deals-winnipeg">Winnipeg deals →</a>')],
        [('How much is all-you-can-eat wings at Wing-O?', '$28.99 per person, every Tuesday from 5 PM to 10 PM, dine-in only.'),
         ('Is there all-you-can-eat wings in Regina?', 'Yes. Wing-O runs all-you-can-eat wings every Tuesday from 5 PM to 10 PM for $28.99, dine-in.'),
         ('Is there all-you-can-eat wings in Winnipeg?', 'Yes. Wing-O at 1530 Dakota St runs all-you-can-eat wings every Tuesday from 5 PM to 10 PM for $28.99, dine-in.'),
         ('Can I share all-you-can-eat wings?', 'No. All-you-can-eat is one person per ticket, no sharing.'),
         ('What is the all-you-can-eat wing record at Wing-O?', '96 wings in Regina and 52 wings in Winnipeg.')],
        'All You Can Eat Wings', loc_block=LOC_BLOCK_ALL)


# ── Food & flavour pages: one page per menu item people search for, and per favourite flavour ──
# Prices come from MENU and flavour names/heat from FLAVORS on the ordering page (DATA), so they never drift.
# Photos are real Wing-O photos in public/images/menu/. No delivery promises here (delivery is switched per store).
FOOD_CSS = """
.ph{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:1rem;margin:1rem 0 .5rem;}
.ph figure{margin:0;background:#fff;border:2px solid #1A1208;padding:6px;box-shadow:4px 4px 0 rgba(27,21,18,.18);}
.ph img{width:100%;height:340px;object-fit:cover;display:block;}
.ph figure.wide{grid-column:1/-1;}
.ph figure.wide img{height:auto;aspect-ratio:4/3;object-fit:contain;background:#1A1208;}
.ph figcaption{font-size:.82rem;color:#555;padding:.35rem .2rem 0;}
.flv{display:flex;flex-wrap:wrap;gap:.4rem;margin:.5rem 0;}
.flv span{background:var(--paper);border:1px solid var(--paper-line);padding:.3rem .6rem;border-radius:4px;font-size:.88rem;}
.flv span i{font-style:normal;font-size:.7rem;font-family:var(--font-head);letter-spacing:1px;text-transform:uppercase;color:#fff;border-radius:3px;padding:.05rem .35rem;margin-left:.3rem;}
.more{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:.5rem;}
.more a{display:block;background:var(--paper);border:1px solid var(--paper-line);padding:.6rem .8rem;font-family:var(--font-head);letter-spacing:1px;text-transform:uppercase;font-size:.85rem;color:var(--ink)!important;text-decoration:none;}
"""
FOOD_LINKS = [g for g in GUIDES if g[0] in ('On the menu', 'Favourite flavours')]


def flavour_heat(name):
    for g, fl in DATA['FLAVORS'].items():
        for f in fl:
            if split_flavour(f)[0] == name:
                return HEAT_WORD.get(DATA['HEAT'].get(f, ''), '')
    return ''


def flavour_chips(names):
    out = ''
    for n in names:
        h = flavour_heat(n)
        out += f'<span>{e(n)}{f"<i class=h-{h}>{h}</i>" if h else ""}</span>'
    return f'<div class="flv">{out}</div>'


def flavours_with(word):
    """Every flavour on the wall that is, or mixes in, `word` (e.g. BBQ Bunt = BBQ + Honey Garlic)."""
    seen, out = set(), []
    for g, fl in DATA['FLAVORS'].items():
        for f in fl:
            name, combo = split_flavour(f)
            if (word.lower() in name.lower() or word.lower() in combo.lower()) and name not in seen:
                seen.add(name); out.append(name)
    return out


def group_flavours(group):
    return [split_flavour(f)[0] for f in DATA['FLAVORS'].get(group, [])]


def menu_rows(keys, names=None):
    rows, ld = '', []
    for k in keys:
        for it in DATA['MENU'].get(k) or []:
            if names and not any(n.lower() in it['name'].lower() for n in names):
                continue
            rows += f'<div class="mi"><div><b>{e(it["name"])}</b><span>{e(it.get("desc", ""))}</span></div><div class="pr">{"".join(f"<span>{e(x)}</span>" for x in item_price(it).split(" / "))}</div></div>'
            ld.append({"@type": "MenuItem", "name": it['name'], "description": it.get('desc', ''),
                       "offers": {"@type": "Offer", "price": f'{it["price"]:.2f}', "priceCurrency": "CAD"}})
    return rows, ld


def food_page(F):
    slug = F['slug']
    photos = ''.join(f'<figure class="wide"><img src="/images/{p[0]}" alt="{e(p[1])}" loading="lazy" width="1200" height="900"><figcaption>{e(p[1])}</figcaption></figure>'
                     if len(p) > 2 and p[2] == 'wide' else
                     f'<figure><img src="/images/{p[0]}" alt="{e(p[1])}" loading="lazy" width="800" height="1200"><figcaption>{e(p[1])}</figcaption></figure>'
                     for p in F['photos'])
    rows, items_ld = menu_rows(F['menu'], F.get('menu_names'))
    secs = ''.join(f'<h3>{e(h)}</h3><p>{t}</p>' for h, t in F['sections'])
    faqs = F['faqs']
    faq_html = ''.join(f'<div class="faq-item"><div class="q">{e(q)}</div><div class="a">{e(a)}</div></div>' for q, a in faqs)
    more = ''.join(f'<a href="{h}">{e(t)}</a>' for _, links in FOOD_LINKS for h, t in links if h != '/' + slug)
    body = f"""<article class="post">
<span class="post-tag">{F['tag']}</span>
<h2>{e(F['headline'])}</h2>
<p>{F['intro']}</p>
<div class="ph">{photos}</div>
{secs}
{F.get('extra', '')}
<p style="margin-top:1rem;"><a class="btn" href="/">Order Online</a> &nbsp; <a href="/menu">Full menu →</a> &nbsp; <a href="/flavours">All 135+ flavours →</a></p>
</article>
{f'<article class="post"><h2>{e(F["menu_title"])}</h2>{rows}<p style="font-size:.85rem;color:#666;margin-top:.6rem;">Prices in CAD, the same at every Wing-O in Regina and Winnipeg, before taxes.</p></article>' if rows else ''}
<article class="post"><h2>Where to get it</h2>{LOC_BLOCK_ALL}</article>
<article class="post"><h2>FAQ</h2>{faq_html}</article>
<article class="post"><h2>More from Wing-O</h2><div class="more">{more}</div></article>"""
    img = f"{SITE}/images/{F['photos'][0][0]}"
    ld = [{"@context": "https://schema.org", "@type": "WebPage", "name": F['headline'], "url": f"{SITE}/{slug}", "description": F['desc'],
           "primaryImageOfPage": img, "isPartOf": {"@type": "WebSite", "name": "Wing-O Restaurants", "url": SITE}},
          {"@context": "https://schema.org", "@type": "FAQPage",
           "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]},
          breadcrumb_ld([('Home', '/'), ('Menu', '/menu'), (F['crumb'], '/' + slug)])]
    if items_ld:
        ld.insert(1, {"@context": "https://schema.org", "@type": "Menu", "name": F['menu_title'], "url": f"{SITE}/{slug}", "inLanguage": "en-CA",
                      "hasMenuSection": [{"@type": "MenuSection", "name": F['menu_title'], "image": img, "hasMenuItem": items_ld}]})
    h = page_x(slug, F['title'], F['desc'], F['h1'], F['hero'], body, ld, [('Home', '/'), ('Menu', '/menu'), (F['crumb'], None)],
               btns=[('Order Online 🍗', '/', ''), ('Menu & Prices', '/menu', 'ghost')])
    h = h.replace('</style>', FOOD_CSS + '</style>', 1).replace(f'content="{SITE}/images/logo.jpg">', f'content="{img}">', 1)
    return slug, h


DEALS_LINE = ('<a href="/best-wing-night-deals-regina">Regina deals</a> · <a href="/best-wing-night-deals-winnipeg">Winnipeg deals</a>')
LOF = ('the <strong>Lord of Flames challenge</strong>: 9 wings in Dead Angel sauce (made with Carolina Reaper) in 9 minutes. '
       '$18.99 to try and free if you finish, plus your name on the wall and the Lord of Flames hoodie. No water, no milk, no napkins until it\'s over. '
       'Signed waiver, 18+ with photo ID, at Albert St, East Regina or Winnipeg.')

FOOD_PAGES = [
 dict(slug='boneless-wings', crumb='Boneless Wings', tag='🍗 Boneless',
      title='Boneless Wings in Regina & Winnipeg, from $7.99 | Wing-O',
      desc='Crispy boneless wings at Wing-O in Regina and Winnipeg, tossed in any of 135+ sauces and dry rubs. Half order $7.99, full $13.99. Mondays: second order 50% off.',
      h1='Boneless <span>Wings</span>', hero='All the sauce, none of the bones.', headline='Boneless wings, tossed fresh in your flavour',
      intro='Wing-O boneless wings are crispy pieces of chicken, fried to order and tossed in your pick of <strong>135+ sauces and dry rubs</strong>. Same flavours as our bone-in wings, easier to eat with one hand.',
      photos=[('menu/garlic-parmesan-boneless-wings.jpg', 'Boneless wings in Garlic Parmesan at Wing-O'), ('menu/garlic-parmesan-boneless-wings-2.jpg', 'Garlic Parmesan boneless wings in a basket')],
      sections=[('Boneless Monday', 'Every <strong>Monday</strong>, buy an order of boneless wings and get the <strong>second order 50% off</strong>. ' + DEALS_LINE),
                ('Flavours that work best on boneless', 'Glazes and creamy sauces cling to boneless pieces. Guests\' favourites: ' + flavour_chips(['Honey Garlic', 'Garlic Parmesan', 'Buffalo', 'Honey Dill', 'Lemon Pepper'])),
                ('Not eating meat?', 'Try our <strong>Cauliflower Wings</strong>: crispy cauliflower tossed in any sauce you like.')],
      menu=['boneless'], menu_title='Boneless wings: prices',
      faqs=[('How much are boneless wings at Wing-O?', 'A half order is $7.99 and a full order is $13.99, the same in Regina and Winnipeg.'),
            ('Is there a boneless wing deal?', 'Yes. Every Monday the second order of boneless wings is 50% off.'),
            ('Can I get any flavour on boneless wings?', 'Yes. Boneless wings come in any of our 135+ sauces and dry rubs.'),
            ('Do you have a meat-free option?', 'Yes. Cauliflower Wings ($12.99) come in any sauce.')]),
 dict(slug='chicken-fingers', crumb='Chicken Fingers', tag='🍗 Chicken Fingers',
      title='Chicken Fingers in Regina & Winnipeg, from $7.99 | Wing-O',
      desc='Crispy chicken fingers at Wing-O in Regina and Winnipeg with your choice of dip, or tossed in any of 135+ sauces. Half order $7.99, full $13.99.',
      h1='Chicken <span>Fingers</span>', hero='Crispy, juicy, dip or toss.', headline='Chicken fingers: dip them or sauce them',
      intro='Our chicken fingers are breaded, fried crispy and served with your <strong>choice of dipping sauce</strong>. Want them saucy? Get them <strong>tossed in any of our 135+ flavours</strong>, just like wings.',
      photos=[('boneless-sauce.jpg', 'Chicken fingers at Wing-O')],
      sections=[('Good for everyone', 'Chicken fingers are the easy pick for kids and anyone who wants crispy chicken without bones. They\'re also one of the choices in every <a href="/party-platters">combo</a>.'),
                ('In a combo', 'Make it a meal with a <strong>Combo for 1</strong>: chicken fingers (or wings or ribs), fries and a can of pop.')],
      menu=['chickenfingers'], menu_title='Chicken fingers: prices',
      faqs=[('How much are chicken fingers at Wing-O?', 'A half order is $7.99 and a full order is $13.99.'),
            ('Can chicken fingers be tossed in sauce?', 'Yes. Get them with a dip, or tossed in any of our 135+ sauces and dry rubs.'),
            ('Are chicken fingers in the combos?', 'Yes. Every combo lets you choose wings, ribs or chicken fingers.')]),
 dict(slug='ribs', crumb='Ribs', tag='🍖 Ribs',
      title='Dry Ribs in Regina & Winnipeg, 135+ Sauces, from $7.99 | Wing-O',
      desc='Pork dry ribs at Wing-O in Regina and Winnipeg, tossed in any of 135+ sauces. Half order $7.99, one order $13.99. Wednesdays: second order of ribs 50% off.',
      h1='Wing-O <span>Ribs</span>', hero='Dry ribs, any sauce you want.', headline='Pork dry ribs, sauced your way',
      intro='Wing-O ribs are <strong>pork dry ribs</strong>, fried crispy and tossed in your pick of <strong>135+ sauces and dry rubs</strong>. Order one flavour or mix and match with two orders or more.',
      photos=[('ribs.jpg', 'Saucy ribs at Wing-O')],
      sections=[('Rib Wednesday', 'Every <strong>Wednesday</strong>, buy an order of ribs and get the <strong>second order 50% off</strong>. ' + DEALS_LINE),
                ('More ways to eat ribs', 'Try the <a href="/poutine">Rib Poutine</a> with cheese curds and our sweet &amp; spicy Thai sauce, or the <strong>A Bit of Other</strong> <a href="/party-platters">platter</a> with 1 lb of ribs and a pile of sides.'),
                ('Popular rib flavours', flavour_chips(['Honey Garlic', 'BBQ', 'Salt & Pepper', 'Honey Dill', 'Lemon Pepper']))],
      menu=['ribs'], menu_title='Ribs: prices',
      faqs=[('What kind of ribs does Wing-O have?', 'Pork dry ribs, tossed in any of our 135+ sauces and dry rubs.'),
            ('How much are ribs at Wing-O?', 'A half order is $7.99 and one order is $13.99. Two to five orders are $25.99 to $58.99.'),
            ('Is there a rib deal?', 'Yes. Every Wednesday the second order of ribs is 50% off.')]),
 dict(slug='chicken-burgers', crumb='Chicken Burgers', tag='🍔 Burgers',
      title='Fried Chicken Burgers in Regina & Winnipeg | Wing-O',
      desc='Fried chicken burgers at Wing-O in Regina and Winnipeg: The Tough Guy (Carolina Reaper), The Dillinator and more. Saturdays: 2 burgers + fries for $20.',
      h1='Fried Chicken <span>Burgers</span>', hero='Double-crunched, stacked high.', headline='Fried chicken burgers, built with our own sauces',
      intro='Every Wing-O burger starts with a <strong>crispy fried chicken breast</strong> and one of our house sauces, from honey dill to Carolina Reaper.',
      photos=[('burger-tough-guy.jpg', 'The Tough Guy fried chicken burger'), ('burger-dillinator.jpg', 'The Dillinator burger with honey dill sauce')],
      sections=[('Saturday burger deal', 'Every <strong>Saturday</strong>: <strong>2 burgers with fries for $20</strong> (drinks not included). ' + DEALS_LINE),
                ('Pick your heat', 'Mild and creamy? Go Dillinator. Want to sweat? <strong>The Tough Guy</strong> is coated in our Carolina Reaper sauce.')],
      menu=['burgers'], menu_title='Burgers: prices',
      faqs=[('What is the spiciest burger at Wing-O?', 'The Tough Guy, coated in our blazing Carolina Reaper sauce.'),
            ('Is there a burger deal?', 'Yes. Every Saturday, 2 burgers with fries are $20 (drinks not included).'),
            ('What burgers does Wing-O have?', 'The Tough Guy, The Dillinator, The Buffalo Stampede, Korean Fried Chicken (KFC) and The Sunset Crunch.')]),
 dict(slug='poutine', crumb='Poutine', tag='🍟 Poutine',
      title='Poutine in Regina & Winnipeg: Chicken, Rib & Classic | Wing-O',
      desc='Poutine at Wing-O in Regina and Winnipeg: Classic from $8.99, Chicken, Rib, Beef and Perogy Poutine and loaded fries. Open late every night.',
      h1='Wing-O <span>Poutine</span>', hero='Fries, curds, gravy. And chicken.', headline='Poutine and loaded fries, late into the night',
      intro='Our poutine starts with crispy golden fries, cheese curds and rich gravy. Then we load it up: <strong>crispy chicken</strong>, <strong>dry ribs</strong>, grilled beef or mini perogies, finished with our <strong>sweet &amp; spicy Thai sauce</strong>.',
      photos=[('menu/poutine-overhead.jpg', 'Four Wing-O poutines on one table'),
              ('menu/perogy-poutine.jpg', 'Perogy Poutine with cheese sauce, sour cream, green onions and bacon bits'),
              ('menu/beef-poutine.jpg', 'Beef Poutine with sauteed veggies and sweet & spicy Thai sauce'),
              ('menu/chicken-poutine.jpg', 'Chicken Poutine at Wing-O')],
      sections=[('Late-night poutine', 'Open until <strong>midnight every day</strong> in Regina and Winnipeg, and until <strong>1 AM Thursday to Saturday</strong> on Albert Street. <a href="/late-night-food-regina">Late night in Regina →</a> · <a href="/late-night-food-winnipeg">Late night in Winnipeg →</a>'),
                ('Feeding a crowd?', 'The <strong>Hot \'n\' Heavy</strong> platter is 3 lbs of fries, 1 lb of cheese curds and 1 lb of gravy with a sauce drizzle. <a href="/party-platters">See platters →</a>')],
      menu=['loaded'], menu_title='Poutine & loaded fries: prices',
      faqs=[('How much is poutine at Wing-O?', 'Classic Poutine is $8.99 small or $13.99 large. Chicken and Beef Poutine are $14.99 and Rib Poutine is $15.99.'),
            ('What is on the Chicken Poutine?', 'Crispy fries loaded with chicken, rich gravy and our sweet & spicy Thai sauce.'),
            ('Can I get poutine late at night?', 'Yes. Wing-O is open until midnight every day, and Albert Street in Regina until 1 AM Thursday to Saturday.')]),
 dict(slug='party-platters', crumb='Party Platters', tag='🎉 Platters',
      title='Party Platters & Wing Platters in Regina & Winnipeg | Wing-O',
      desc='Wing and appetizer platters at Wing-O in Regina and Winnipeg: A Bit of Other and Making Love platters $34.99, Too Much Platter $56.99, combos for 1 to 4 and catering.',
      h1='Party <span>Platters</span>', hero='Wings, sides and dips for the whole crew.', headline='Platters for game night, parties and the office',
      intro='Our platters put wings or ribs, fries and a stack of starters in one box. Here\'s what\'s actually in them, straight from our kitchen.',
      photos=[('menu/party-platter-making-love.jpg', 'Making Love Platter: wings, empanadas, fries, jalapeño poppers and mozza sticks'),
              ('menu/party-platter-a-bit-of-other.jpg', 'A Bit of Other Platter sides: curly fries, mini perogies, dumplings, mozza sticks and pickle spears')],
      sections=[('Combos for 1 to 4', 'Combos come with wings, ribs or chicken fingers, fries and pop, from the Combo for 1 ($17.45) to the Combo for 4 ($67.99).'),
                ('Bigger events', 'For office lunches, birthdays and job sites, our <a href="/catering.html">catering</a> packs wings, apps and salads in labelled trays. 48 hours notice.')],
      menu=['platters', 'combos'], menu_title='Platters & combos: prices',
      faqs=[('What is in the Making Love Platter?', 'A full order of wings, empanadas, large fries, jalapeño poppers and mozza sticks, for $34.99.'),
            ('What is in the A Bit of Other Platter?', '1 lb of ribs, a pickle spear, large curly fries, mini perogies, dumplings and mozza sticks, for $34.99. Upgrade the ribs to wings for $4.'),
            ('Do you cater?', 'Yes. Catering trays of wings, apps and salads with 48 hours notice. See our catering page.')]),
 dict(slug='deep-fried-desserts', crumb='Deep Fried Desserts', tag='🌙 Midnight Ecstasy',
      title='Deep Fried Oreos & Desserts in Regina & Winnipeg | Wing-O',
      desc='Deep fried Oreos from $0.99, deep fried Mars bars and cookie dough at Wing-O in Regina and Winnipeg, dusted with powdered sugar. Open late.',
      h1='Deep Fried <span>Desserts</span>', hero='Midnight Ecstasy: dessert, but fried.', headline='Deep fried Oreos, Mars bars and cookie dough',
      intro='Our <strong>Midnight Ecstasy</strong> menu is dessert straight out of the fryer: warm, crispy outside, melty inside and dusted with powdered sugar.',
      photos=[('menu/deep-fried-oreos.jpg', 'Deep fried Oreos dusted with powdered sugar'), ('menu/deep-fried-cookie-dough.jpg', 'Deep fried cookie dough')],
      sections=[('Built for late nights', 'Open until midnight every day (1 AM Thursday to Saturday on Albert Street), so dessert can happen whenever it needs to.'),
                ('Add it to any order', 'One deep fried Oreo is $0.99, so it\'s an easy add-on to your wings.')],
      menu=['midnight'], menu_title='Desserts: prices',
      faqs=[('How much are deep fried Oreos at Wing-O?', '$0.99 for one, $5.99 for 6 and $10.49 for 12.'),
            ('What deep fried desserts does Wing-O have?', 'Deep fried Oreos, deep fried Mars bars and deep fried cookie dough (Peanut Butter, Double Chocolate or Monster), plus tiramisu cake.'),
            ('Can I order dessert late?', 'Yes, until midnight every day, and until 1 AM Thursday to Saturday on Albert Street.')]),
 dict(slug='lunch-specials', crumb='$10 Lunch', tag='☀️ Lunch',
      title='$10 Lunch Special in Regina & Winnipeg: Wings + Fries | Wing-O',
      desc='The Wing-O $10 lunch: one order of wings in any of 135+ flavours plus small fries. 7 days a week, 11 AM to 3:30 PM, pickup, in Regina and Winnipeg.',
      h1='The $10 <span>Lunch</span>', hero='Wings + fries, ten bucks, every day.', headline='$10 lunch: wings and fries, 7 days a week',
      intro='Every day from <strong>11 AM to 3:30 PM</strong>: <strong>one order of wings</strong> in any of our 135+ flavours plus <strong>small fries for $10</strong>. Pickup only, so order ahead online and it\'s ready when you get there.',
      photos=[('menu/lunch-deal-10.jpg', 'Wing-O $10 lunch deal: wings and fries')],
      sections=[('Hungrier?', 'A <strong>Combo for 1</strong> ($17.45) adds a can of pop and lets you pick wings, ribs or chicken fingers.'),
                ('Feeding the office?', 'Our <a href="/catering.html">catering</a> does labelled trays for office lunches with 48 hours notice.')],
      menu=['combos'], menu_names=['Combo for 1'], menu_title='Lunch: prices',
      extra='<div class="mi"><div><b>$10 Lunch Deal</b><span>One order of wings in any flavour plus small fries. Every day, 11 AM–3:30 PM, pickup.</span></div><div class="pr"><span>$10.00</span></div></div>',
      faqs=[('What is the Wing-O lunch deal?', 'One order of wings in any of 135+ flavours plus small fries for $10.'),
            ('When is the lunch deal?', 'Every day, 11 AM to 3:30 PM.'),
            ('Is the lunch deal for pickup?', 'Yes, pickup only. Order ahead online and skip the wait.')]),
]


def sauce_page(slug, name, crumb, title, desc, h1, hero, headline, intro, photos, sections, faqs, chips):
    return dict(slug=slug, crumb=crumb, tag='🔥 Flavour', title=title, desc=desc, h1=h1, hero=hero, headline=headline, intro=intro,
                photos=photos, sections=sections + [('Similar flavours on the wall', flavour_chips(chips))],
                menu=['wings', 'boneless'], menu_names=['Half Order', 'One Order', 'Full Order'], menu_title=f'{name} wings: prices',
                faqs=faqs)


FOOD_PAGES += [
 sauce_page('honey-garlic-wings', 'Honey Garlic', 'Honey Garlic Wings',
            'Honey Garlic Wings in Regina & Winnipeg | Wing-O', 'Honey Garlic wings at Wing-O in Regina and Winnipeg: sweet, sticky and garlicky, on bone-in or boneless wings, ribs or chicken fingers. Half order $7.99.',
            'Honey Garlic <span>Wings</span>', 'Sweet, sticky, garlicky. The classic.', 'Honey Garlic wings: the one everybody orders',
            'Honey Garlic is one of our <strong>Flirty Ones</strong>, the classics everyone starts with. It\'s a sweet, sticky glaze with real garlic: no heat, all flavour, and a favourite with kids and first-timers.',
            [('wings-hero.jpg', 'Saucy wings at Wing-O')],
            [('Get it on anything', 'Honey Garlic works on bone-in wings, <a href="/boneless-wings">boneless</a>, <a href="/ribs">ribs</a> and <a href="/chicken-fingers">chicken fingers</a>.'),
             ('Like it with a kick?', 'Try <strong>BBQ Bunt</strong> (BBQ + Honey Garlic), or order two flavours with two orders and go half Honey Garlic, half <a href="/hot-wings">something hot</a>.')],
            [('Is Honey Garlic spicy?', 'No. Honey Garlic is sweet and garlicky with no heat.'),
             ('How much are Honey Garlic wings?', 'Half order $7.99, one order $13.99. Every flavour is the same price.'),
             ('Can I get Honey Garlic on boneless wings?', 'Yes, and on ribs and chicken fingers too.')],
            flavours_with('Honey Garlic') + ['Honey Dill', 'BBQ']),
 sauce_page('honey-dill-wings', 'Honey Dill', 'Honey Dill Wings',
            'Honey Dill Wings in Regina & Winnipeg | Wing-O', 'Honey Dill wings at Wing-O in Regina and Winnipeg: the Prairie favourite, sweet and creamy, on wings, boneless or ribs, plus The Dillinator burger.',
            'Honey Dill <span>Wings</span>', 'The Prairie favourite.', 'Honey Dill: the Prairies\' own sauce, on wings',
            'If you grew up in Manitoba or Saskatchewan, you know honey dill. We toss it on wings: <strong>sweet, creamy and herby</strong>, no heat. It\'s one of our <strong>Flirty Ones</strong> and a top pick in Winnipeg.',
            [('burger-dillinator.jpg', 'The Dillinator: fried chicken burger with honey dill sauce')],
            [('Honey dill on a burger', '<strong>The Dillinator</strong> is double-crunched chicken with honey dill sauce, pickle chips, romaine and Swiss. <a href="/chicken-burgers">See burgers →</a>'),
             ('As a dip', 'Honey dill is also great as a dip for <a href="/chicken-fingers">chicken fingers</a>.')],
            [('Is Honey Dill spicy?', 'No. Honey Dill is sweet, creamy and herby with no heat.'),
             ('What is honey dill sauce?', 'A sweet, creamy dill sauce loved across Manitoba and Saskatchewan. At Wing-O it\'s a wing sauce and the star of The Dillinator burger.'),
             ('How much are Honey Dill wings?', 'Half order $7.99, one order $13.99.')],
            flavours_with('Dill') + ['Honey Garlic']),
 sauce_page('buffalo-wings', 'Buffalo', 'Buffalo Wings',
            'Buffalo Wings in Regina & Winnipeg | Wing-O', 'Buffalo wings at Wing-O in Regina and Winnipeg: classic tangy Buffalo and creamy Buffalo Ranch, medium heat, on bone-in or boneless wings. Half order $7.99.',
            'Buffalo <span>Wings</span>', 'Tangy, buttery, medium heat.', 'Buffalo wings, the original hot wing',
            'Buffalo is the classic hot wing: <strong>tangy, buttery and medium heat</strong>. Want it cooler? <strong>Buffalo Ranch</strong> mixes in creamy ranch.',
            [('menu/hot-wings-ranch-drizzle.jpg', 'Saucy wings with a ranch drizzle at Wing-O')],
            [('Buffalo on a burger', '<strong>The Buffalo Stampede</strong>: crispy chicken tossed in our house-made buffalo sauce with coleslaw, pickles and mozzarella. <a href="/chicken-burgers">See burgers →</a>'),
             ('Want more heat?', 'Step up to <strong>Hot</strong>, Devil\'s Kiss or Dead Angel. <a href="/hot-wings">Our hottest wings →</a>')],
            [('How hot are Buffalo wings at Wing-O?', 'Medium. Buffalo has a tangy kick without being too hot.'),
             ('What is Buffalo Ranch?', 'Our Buffalo sauce mixed with creamy ranch: same flavour, a little cooler.'),
             ('How much are Buffalo wings?', 'Half order $7.99, one order $13.99.')],
            flavours_with('Buffalo') + ['Medium', 'Hot']),
 sauce_page('garlic-parmesan-wings', 'Garlic Parmesan', 'Garlic Parmesan Wings',
            'Garlic Parmesan Wings in Regina & Winnipeg | Wing-O', 'Garlic Parmesan wings at Wing-O in Regina and Winnipeg: buttery garlic sauce with parmesan, mild, on bone-in or boneless wings. Half order $7.99.',
            'Garlic Parmesan <span>Wings</span>', 'Garlicky, cheesy, mild.', 'Garlic Parmesan wings: cheesy, garlicky, no burn',
            'Garlic Parmesan is from our <strong>Have To Do It</strong> group: creamy, cheesy and garlicky. Wings tossed in garlic sauce and finished with <strong>parmesan</strong>. Mild heat.',
            [('menu/garlic-parmesan-boneless-wings.jpg', 'Garlic Parmesan boneless wings at Wing-O'), ('menu/garlic-parmesan-boneless-wings-2.jpg', 'Garlic Parmesan boneless wings in a basket')],
            [('Best on boneless', 'Parmesan grabs onto <a href="/boneless-wings">boneless wings</a> perfectly, and Mondays the second order of boneless is 50% off.')],
            [('Is Garlic Parmesan spicy?', 'No, it\'s mild: garlicky and cheesy.'),
             ('Can I get Garlic Parmesan on boneless wings?', 'Yes, it\'s one of the most popular boneless flavours.'),
             ('How much are Garlic Parmesan wings?', 'Half order $7.99, one order $13.99.')],
            group_flavours('Have To Do It')),
 sauce_page('dry-rub-wings', 'Dry rub', 'Dry Rub Wings',
            'Dry Rub Wings in Regina & Winnipeg | Wing-O', f'Dry rub wings at Wing-O in Regina and Winnipeg: {len(group_flavours("Rub It"))} dry rubs including Salt & Pepper, Lemon Pepper, Salt & Vinegar and Dill Pickle. Crispy, no mess.',
            'Dry Rub <span>Wings</span>', 'All the flavour, none of the mess.', 'Dry rub wings: crispy, seasoned, no sticky fingers',
            f'Not a sauce person? Our <strong>Rub It</strong> group has <strong>{len(group_flavours("Rub It"))} dry rubs</strong>, seasoned right onto crispy wings so they stay crunchy. Classic picks: <strong>Salt &amp; Pepper</strong> and <strong>Lemon Pepper</strong>.',
            [('menu/salt-and-pepper-wings.jpg', 'Crispy dry wings at Wing-O')],
            [('Every dry rub we make', flavour_chips(group_flavours('Rub It'))),
             ('Dry ribs too', 'Every rub works on our <a href="/ribs">pork dry ribs</a>.')],
            [('Does Wing-O have dry rub wings?', f'Yes, {len(group_flavours("Rub It"))} dry rubs including Salt & Pepper, Lemon Pepper, Salt & Vinegar and Dill Pickle.'),
             ('Are dry rub wings crispy?', 'Yes. The seasoning goes on dry, so the wings stay crunchy.'),
             ('How much are dry rub wings?', 'The same as every flavour: half order $7.99, one order $13.99.')],
            ['Salt & Pepper', 'Lemon Pepper']),
 sauce_page('hot-wings', 'Hot', 'Hot Wings',
            'Hottest Wings in Regina & Winnipeg: Carolina Reaper | Wing-O', 'The hottest wings in Regina and Winnipeg: Dead Angel, made with Carolina Reaper, and the Lord of Flames challenge: 9 wings, 9 minutes, free if you finish.',
            'Hot <span>Wings</span>', 'From Hot to Dead Angel. Bring milk.', 'The hottest wings in town, and the Lord of Flames challenge',
            'Our <strong>Hot As Hell</strong> group runs from Mild all the way to <strong>Dead Angel</strong>, made in-house with <strong>Carolina Reaper</strong>. If you can handle that, there\'s ' + LOF,
            [('menu/lord-of-flames-challenge.jpg', 'The Lord of Flames challenge at Wing-O: can you finish the stack?', 'wide'),
             ('menu/hot-wings-bowl.jpg', 'Hot wings at Wing-O'), ('menu/hot-wings-close-up.jpg', 'Close-up of saucy hot wings')],
            [('The heat ladder', 'Work your way up: <strong>Medium</strong> → <strong>Hot</strong> → <strong>Devil\'s Kiss</strong> (sweet first, then it bites back) → <strong>Dead Angel</strong> (Carolina Reaper).'),
             ('Hot as Hell flavours', flavour_chips(group_flavours('Hot As Hell'))),
             ('Burger with a burn', '<strong>The Tough Guy</strong> burger is coated in our Carolina Reaper sauce. <a href="/chicken-burgers">See burgers →</a>')],
            [('What is the hottest wing at Wing-O?', 'Dead Angel, made with Carolina Reaper.'),
             ('What is the Lord of Flames challenge?', '9 wings in Dead Angel sauce in 9 minutes. $18.99 to try, free if you finish, plus your name on the wall and the Lord of Flames hoodie. No water, milk or napkins until it\'s over. 18+ with photo ID and a signed waiver.'),
             ('Where can I do the Lord of Flames challenge?', 'At Wing-O Albert St and East Regina in Regina, and at 1530 Dakota St in Winnipeg.')],
            ['Devil\'s Kiss', 'Hot', 'Dead Angel', 'Spicy Mammilla']),
]


def llms_txt():
    groups = '\n'.join(f'- {g}: ' + ', '.join(split_flavour(f)[0] for f in fl) for g, fl in DATA['FLAVORS'].items())
    return f"""# Wing-O Restaurants

> Wing-O is a chicken wing restaurant from Regina, Saskatchewan, Canada, now also in Winnipeg, Manitoba, known for 135+ wing flavours (sauces and dry rubs made from scratch), crispy bone-in and boneless wings, fried chicken burgers, poutine and late-night hours. Tagline: "More Than Wings". Online ordering for pickup and delivery at https://wingorestaurants.com.

## Locations
- Wing-O Albert Street: #3 - 155 Albert St N, Regina, SK. Phone 639-997-0553. Sun-Wed 11 AM-12 AM, Thu-Sat 11 AM-1 AM. Pickup and delivery. https://wingorestaurants.com/regina-albert-st
- Wing-O East Regina: 534 University Park Drive, Regina, SK. Phone 306-522-2114. Every day 11 AM-12 AM. Pickup and delivery. https://wingorestaurants.com/regina-east
- Wing-O Regina Beach: 110 Centre St, Regina Beach, SK. Summer location (every day 11 AM-10 PM in season), currently closed for the season. https://wingorestaurants.com/regina-beach
- Wing-O Winnipeg: 1530 Dakota St, Unit 4001, Winnipeg, MB (St. Vital). Phone 204-255-4055. Every day 11 AM-12 AM. Pickup and delivery. Open since November 5, 2026. https://wingorestaurants.com/winnipeg

## Menu and prices (CAD)
- Prices and weekly deals are the same in Regina and Winnipeg.
- Bone-in or boneless wings: half order $7.99, full order $13.99. Ribs and chicken fingers the same.
- Fried chicken burgers $15.99-$18.99 (The Tough Guy with Carolina Reaper, The Dillinator, The Buffalo Stampede, Korean Fried Chicken, The Sunset Crunch), served with fries and a drink.
- Combos from $17.45 (for 1) to $67.99 (for 4). Platters $29.99-$56.99. Poutine from $8.99.
- Delivery: $5.50 flat (anywhere in Regina; Winnipeg from 1530 Dakota St). First online order: 15% off full-price items on orders of $25+. Online orders after 11 PM: 10% off full-price items. Daily deals are not discounted further.
- Full menu: https://wingorestaurants.com/menu

## Weekly deals
- Sunday: 89 cent wings (minimum 10)
- Monday: boneless wings, second order 50% off
- Tuesday: all-you-can-eat wings $28.99, 5-10 PM, dine-in (records: 96 wings Regina, 52 Winnipeg). https://wingorestaurants.com/all-you-can-eat-wings
- Wednesday: ribs, second order 50% off
- Thursday: wing night, second order of wings 50% off
- Friday: 3 orders of wings for $30
- Saturday: 2 burgers with fries for $20 (drinks not included)
- Every day: $10 lunch (wings + small fries), 11 AM-3:30 PM, pickup
- Details: https://wingorestaurants.com/best-wing-night-deals-regina (Regina) and https://wingorestaurants.com/best-wing-night-deals-winnipeg (Winnipeg)

## Flavours ({flavour_count()} sauces and dry rubs; hottest is Dead Angel, Carolina Reaper)
{groups}
- Every flavour with heat levels: https://wingorestaurants.com/flavours

## Loyalty
- Saucy Stamps: free loyalty card. 10 orders = a free half order of wings. Sign up at https://wingorestaurants.com

## More
- Best wings in Regina: https://wingorestaurants.com/best-wings-regina
- Late night food in Regina: https://wingorestaurants.com/late-night-food-regina
- Fried chicken in Regina: https://wingorestaurants.com/fried-chicken-regina
- Best wings in Winnipeg: https://wingorestaurants.com/best-wings-winnipeg
- Wing night deals in Winnipeg: https://wingorestaurants.com/best-wing-night-deals-winnipeg
- Late night food in Winnipeg: https://wingorestaurants.com/late-night-food-winnipeg
- Fried chicken in Winnipeg: https://wingorestaurants.com/fried-chicken-winnipeg
- Catering: https://wingorestaurants.com/catering.html
- FAQ: https://wingorestaurants.com/faq.html
- Careers: https://wingorestaurants.com/careers.html
- Franchising: https://wingorestaurants.com/#franchise
- Contact: besaucy@wingorestaurants.com
"""


SITEMAP_PAGES = [('/', 'daily', '1.0'), ('/order', 'daily', '0.9'), ('/menu', 'weekly', '0.9'), ('/flavours', 'weekly', '0.9'),
                 ('/regina-albert-st', 'monthly', '0.8'), ('/regina-east', 'monthly', '0.8'), ('/regina-beach', 'monthly', '0.7'), ('/regina-rochdale', 'monthly', '0.5'), ('/moose-jaw', 'monthly', '0.5'),
                 ('/winnipeg', 'weekly', '0.8'), ('/best-wings-regina', 'monthly', '0.7'), ('/best-wing-night-deals-regina', 'weekly', '0.7'),
                 ('/late-night-food-regina', 'monthly', '0.7'), ('/fried-chicken-regina', 'monthly', '0.6'),
                 ('/best-wings-winnipeg', 'monthly', '0.7'), ('/best-wing-night-deals-winnipeg', 'weekly', '0.7'),
                 ('/late-night-food-winnipeg', 'monthly', '0.7'), ('/fried-chicken-winnipeg', 'monthly', '0.6'), ('/all-you-can-eat-wings', 'weekly', '0.7'),
                 ('/gift-cards', 'weekly', '0.8'), ('/merch', 'weekly', '0.7'), ('/catering.html', 'monthly', '0.6'),
                 ('/careers.html', 'monthly', '0.5'), ('/blog.html', 'weekly', '0.5'), ('/faq.html', 'monthly', '0.5')]
SITEMAP_PAGES += [('/' + F['slug'], 'monthly', '0.7') for F in FOOD_PAGES]


def sitemap():
    urls = ''.join(f'  <url>\n    <loc>{SITE}{p}</loc>\n    <lastmod>{UPDATED}</lastmod>\n    <changefreq>{c}</changefreq>\n    <priority>{pr}</priority>\n  </url>\n'
                   for p, c, pr in SITEMAP_PAGES)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n'


if __name__ == '__main__':
    for L in LOCS:
        open(os.path.join(OUT, L['slug'] + '.html'), 'w').write(location_page(L))
        print('wrote', L['slug'])
    for fn in (deals_post, fried_chicken_post, menu_page, flavours_page, best_wings_post, late_night_post,
               wpg_best_wings, wpg_deals, wpg_late_night, wpg_fried_chicken, ayce_page, rochdale_page, moose_jaw_page):
        slug, h = fn()
        open(os.path.join(OUT, slug + '.html'), 'w').write(h)
        print('wrote', slug)
    for F in FOOD_PAGES:
        slug, h = food_page(F)
        open(os.path.join(OUT, slug + '.html'), 'w').write(h)
        print('wrote', slug)
    open(os.path.join(OUT, 'llms.txt'), 'w').write(llms_txt())
    open(os.path.join(OUT, 'sitemap.xml'), 'w').write(sitemap())
    print('wrote llms.txt, sitemap.xml')
