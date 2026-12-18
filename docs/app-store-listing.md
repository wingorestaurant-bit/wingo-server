# Wing-O app: store listing kit

Copy-paste answers for Google Play Console (and later the App Store).

## Basics
- **App name** (30 max): `Wing-O: Wings & Fried Chicken`
- **Package ID**: `com.wingorestaurants.app`
- **Category**: Food & Drink
- **Contact email**: `privacy@wingorestaurants.com` (forwards to the main inbox)
- **Website**: https://wingorestaurants.com
- **Privacy policy**: https://wingorestaurants.com/privacy
- **Free / paid**: Free, no in-app purchases (food is paid through checkout at the restaurant's payment processor, which Play allows for physical goods)
- **Ads**: No

## Short description (80 max)
`Order wings, ribs & fried chicken. 135+ flavours, rewards and daily deals.`

## Full description
```
Wing-O — More Than Wings. Regina's original wing spot, now in your pocket.

ORDER IN SECONDS
Pick your store, build your order and pay ahead for pickup. Wings, boneless, ribs, fried chicken, burgers, poutine and deep-fried desserts.

135+ FLAVOURS
From Honey Garlic to Carolina Reaper, sauces and dry rubs for every heat level. Not sure? Let the flavour finder pick for you.

DAILY DEALS
See today's special the moment you open the app: Lunch $10, BOGO Ribs Wednesday, game-night wings and more. Turn on alerts so you never miss one.

REWARDS
Collect stamps on every order and unlock free food.

GIFT CARDS
Send a Wing-O gift card in a minute.

LOCATIONS
Regina: Albert St & East Regina (University Park Dr)
Winnipeg: Dakota St
Regina Beach: seasonal

Open late. Sauce Boss approved.
```

## Graphics
- **App icon 512×512**: `public/images/app-icon-512.png`
- **Feature graphic 1024×500**: `docs/play-feature-graphic.png`
- **Phone screenshots** (min 2): `public/images/app/shot-home.jpg`, `shot-order.jpg`, `shot-flavours.jpg` (1080×1920). Fresh screenshots from the S26 are even better.

## Data safety form
Data collected and shared? **Yes, collected. Not sold.** Shared only with service providers (Play counts this as "not shared").
Encrypted in transit: **Yes**. Users can request deletion: **Yes** (email privacy@wingorestaurants.com).

| Data type | Collected | Purpose | Optional? |
|---|---|---|---|
| Name | Yes | App functionality (orders) | Required to order |
| Email address | Yes | App functionality, marketing (opt-in) | Required to order |
| Phone number | Yes | App functionality, account (rewards) | Required to order |
| Address (delivery) | Yes | App functionality | Optional |
| Purchase history | Yes | App functionality, analytics | Required |
| Payment info | **No** (card goes straight to Clover, our processor) | | |
| App interactions / page views | Yes | Analytics | Required |
| Device or other IDs (push token) | Yes | App functionality (deal alerts) | Optional |
| Precise / approximate location | No | | |
| Photos, contacts, messages | No | | |

## Content rating questionnaire
- Category: **All other app types** (utility / ordering)
- Violence, sexual content, profanity, drugs, gambling: **No** to all
- Alcohol: **No** (no alcohol sold in the app)
- User-generated content / chat between users: **No**
- Shares location: **No**
- Digital purchases: **No**
Expected rating: **Everyone / PEGI 3**

## Target audience
- Age groups: **18+** (simplest; avoids the Families policy)
- Appeals to children: **No**

## Other declarations
- Government app: No · Financial features: No · Health: No · News: No
- Ads ID: **No** (the app doesn't use the advertising ID)
- App access: all features available without login. No test account needed.

## PWABuilder settings (Android)
- Package ID: `com.wingorestaurants.app`
- App name: `Wing-O` · Launcher name: `Wing-O`
- Start URL: `/order?source=app`
- Theme colour `#E8190A`, background `#F2E8D3`, nav bar `#0D0D0D`
- Signing key: **Create new**. Download the zip and keep `signing.keystore` and `signing-key-info.txt` somewhere safe (Google Drive folder only you can see). Never send them to anyone.
- Send back only: the `assetlinks.json` file from the zip (it holds a public fingerprint, safe to share).
- After uploading to Play, also send the **App signing key certificate SHA-256** from Play Console → Test and release → App integrity → App signing. Both fingerprints go into the site.
