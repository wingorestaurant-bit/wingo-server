# Wing-O growth stack: setup guide

Seven open-source tools, each running as its own service in the same Railway project as the website. The website side is already built (growth-hooks.js, app-extras.js). Each tool switches on when its Railway variables are added.

**Deploying a tool:** Railway → your project → **+ New** → **Template** → search the name → **Deploy**. If there's no template, use **+ New → Docker Image** with the image listed below.

**Cost:** each service adds Railway usage. Rough estimates, so check Railway's usage page after a week:

| Tool | Rough monthly cost |
|---|---|
| Uptime Kuma | $3–5 |
| n8n | $5–10 |
| Postiz | $10–15 |
| Chatwoot | $15–25 |
| Twenty CRM | $10–20 |
| Metabase | $10–20 |

All six together come to roughly $55–95 a month. Start with the first three and add the rest when they earn their keep.

---

## 1. Uptime Kuma: alerts when the website is down (do first, about 10 min)
- **Deploy:** template "Uptime Kuma" (image `louislam/uptime-kuma:1`). Add a **volume** mounted at `/app/data` so settings survive restarts.
- Open it and create the admin login.
- **Add monitors** (Add New Monitor):

  | Type | URL | Keyword | Every |
  |---|---|---|---|
  | HTTP(s) – Keyword | https://wingorestaurants.com/api/health/deep | `"status":"ok"` | 60 s |
  | HTTP(s) – Keyword | https://wingorestaurants.com/order | `Wing-O` | 120 s |
  | HTTP(s) | the n8n, Chatwoot, Postiz URLs once they exist | | 300 s |

  `/api/health/deep` checks the server **and** the database. If the database is down it answers 503, so you're alerted even when the page itself still loads.
- **Notifications:** Settings → Notifications.
  - **Telegram** (instant on your phone): create a bot with @BotFather, then message @userinfobot to get your chat ID.
  - **Email**: SMTP host `smtp.resend.com`, port 465, user `resend`, password = your Resend API key.
- **Optional status page:** Status Pages → New → `status.wingorestaurants.com`.

## 2. n8n: automations (about 20 min)
- **Deploy:** template "n8n" (with Postgres).
- **Variables on the n8n service:**
  ```
  NODE_FUNCTION_ALLOW_BUILTIN=crypto
  N8N_BLOCK_ENV_ACCESS_IN_NODE=false
  WINGO_WEBHOOK_SECRET=<make up a long random password>
  TELEGRAM_BOT_TOKEN=<from @BotFather>      TELEGRAM_CHAT_ID=<your chat id>
  BIG_ORDER_AMOUNT=150
  ```
- In n8n: **Workflows → Import from file** → `docs/n8n/wingo-events.json` → **Activate**.
- Copy the workflow's **Production URL** (it ends with `/webhook/wingo-events`).
- **Variables on wingo-server:**
  ```
  N8N_WEBHOOK_URL=<that production URL>
  N8N_WEBHOOK_SECRET=<same value as WINGO_WEBHOOK_SECRET>
  ```
- **Result:** Telegram pings for franchise leads, catering requests, big orders (over $150) and website alerts. When Twenty is set up (step 5), leads also land in the CRM.
- **More ideas to build in n8n later:**
  - a weekly sales email
  - a "no orders in 2 hours at dinner time" alert
  - auto-posting each day's deal to Postiz

## 3. Postiz: schedule Instagram, Facebook and TikTok posts (about 30 min)
- **Deploy:** template "Postiz" (Railway has an Instagram-ready Postiz template). Set its URL variables to the Railway domain it gives you.
- **Connect Instagram and Facebook:**
  1. Create a Meta app at developers.facebook.com (type **Business**).
  2. Add the **Instagram** and **Facebook Login** products.
  3. Put the app ID and secret into Postiz's variables.
  4. Add @wingorestaurants as an **Instagram Tester** under App Roles until Meta approves the app.
- **TikTok:** same idea, with an app at developers.tiktok.com.
- **Routine:** every Sunday night, queue the week's 7 deal posts. Stories still go up by hand. Instagram's API doesn't allow scheduling stories for most accounts.

## 4. Chatwoot: one inbox for Instagram DMs, Facebook, WhatsApp and website chat (about 30 min)
- **Deploy:** template "Chatwoot" (comes with Postgres, Redis and Sidekiq). Create the admin account.
- **Website chat:**
  1. Settings → Inboxes → Add → **Website**. Name: Wing-O, domain: wingorestaurants.com.
  2. Copy the **website token**.
  3. **Variables on wingo-server:**
     ```
     CHATWOOT_BASE_URL=https://<your-chatwoot>.up.railway.app
     CHATWOOT_WEBSITE_TOKEN=<token>
     ```
  4. The "Chat with us" bubble then appears on the home and order pages, sitting above the Order button.
- **Instagram, Facebook and WhatsApp:** self-hosted Chatwoot needs your own Meta app. Add `FB_APP_ID`, `FB_APP_SECRET`, `FB_VERIFY_TOKEN` and `IG_VERIFY_TOKEN` to Chatwoot's variables (Chatwoot docs: "Facebook / Instagram channel"), then add the inboxes. You can reuse the same Meta app as Postiz.
- **Canned responses** (Settings → Canned Responses):
  - `/hours`: "We're open 11 AM till late every day. Order: wingorestaurants.com/order"
  - `/catering`: "We'd love to cater! Fill this in and we'll confirm within a day: wingorestaurants.com/catering"
  - `/deal`: today's deal
- **Phones:** install the Chatwoot app (iOS/Android) for staff and log in with your Chatwoot URL.

## 5. Twenty CRM: franchise and catering pipeline (about 15 min)
- **Deploy:** template "Twenty" (image `twentycrm/twenty`, with Postgres and Redis). Create the workspace.
- Settings → **APIs & Webhooks** → create an API key.
- **Variables on the n8n service:**
  ```
  TWENTY_API_URL=https://<your-twenty>.up.railway.app
  TWENTY_API_KEY=<key>
  ```
- **Result:** every franchise inquiry becomes a **Person** plus an **Opportunity** ("Franchise: Saskatoon"). Catering requests become "Catering WC-123456" with the dollar amount. Move cards through the stages as you follow up. Add Swift Current Mall (Bing, Leslie) by hand.

## 6. Metabase: ask your sales data anything (about 20 min)
- **Deploy:** template "Metabase" (image `metabase/metabase`). Give it at least 1 GB of memory.
- **Make a read-only database user** so Metabase can't change anything. In MongoDB Atlas: Database Access → Add user → role **Only read any database** (or `read` on the Wing-O database). Copy its connection string.
- **Connect it:** Metabase → Admin → Databases → Add → **MongoDB** → paste the connection string.
- **Starter questions** (New → Question → `orders` collection):
  - Sales by store by day of week (Sum of `total`, group by `locationId` and day of week of `createdAt`).
  - Top 20 flavours (`items.flavor`, count).
  - Orders by hour on Jets 99¢ nights vs normal Tuesdays.
  - Repeat customers (count of orders per `customer.phone` > 1).
  - Email and SMS results (`source.s` = email or sms).
- **Weekly report:** Dashboard → Subscriptions → email it every Monday at 8 AM.

## 7. Remotion (honourable mention): videos made from code
- **Not set up, on purpose.** Remotion needs a **paid company licence** for businesses with more than 3 people.
- The story videos we've been making (the Friday group chat and the Saturday "not hungry" ones) use the same approach with free tools, so there's no need to pay for it now. Send a deal, photos or a clip and I'll make the video.
- Revisit if you want hundreds of personalised videos automatically, like "Happy birthday {name}" for every Sauce Pass member.

---

## Variables summary

| Service | Variables |
|---|---|
| wingo-server | `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, `CHATWOOT_BASE_URL`, `CHATWOOT_WEBSITE_TOKEN` |
| n8n | `NODE_FUNCTION_ALLOW_BUILTIN=crypto`, `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`, `WINGO_WEBHOOK_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TWENTY_API_URL`, `TWENTY_API_KEY`, `BIG_ORDER_AMOUNT` |

To check n8n is connected: POST `/api/growth/test` with the admin password, or ask Claude to. A "✅ n8n is connected" Telegram message arrives.
