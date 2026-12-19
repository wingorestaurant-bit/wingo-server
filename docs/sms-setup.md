# Wing-O deal texts: Twilio setup

The code is ready (sms.js). These steps connect your Twilio account. Total time is about 20 minutes, plus a few days to 2 weeks for Twilio to approve the number.

## 1. Make the account
1. Sign up at **twilio.com** with the business email. Choose: *Product: SMS · Use: Marketing · Language: No code*.
2. Upgrade from trial: **Admin → Account billing → Upgrade**. Add a card and load $20. A trial account can only text verified numbers.

## 2. Buy a toll-free number
**Phone Numbers → Manage → Buy a number** → Country **Canada** (or US if no Canadian toll-free numbers are listed) → tick **Toll-free** and **SMS** → buy one. They cost a couple of dollars a month.

## 3. Submit toll-free verification
**Phone Numbers → Manage → Active numbers → (your number) → Toll-Free Verification**. Copy and paste these answers:

| Field | Answer |
|---|---|
| Business name | Wingo Restaurants Limited |
| Business website | https://wingorestaurants.com |
| Business address | 202 Thomson Ave, Regina, SK S4N 5L4, Canada |
| Contact | Your name, business email and phone |
| Estimated monthly volume | 10,000 |
| Use case category | Marketing |
| Use case description | Wing-O Restaurants (wing restaurants in Regina, SK and Winnipeg, MB) sends promotional texts about daily food deals (for example "Friday: 27 wings, 3 flavours, $30") to customers who opted in. Max 2 messages a week, sent 9 AM–9 PM. Each message names Wing-O and says "Reply STOP to opt out". |
| Opt-in type | Web form, and keyword (customers text WINGO to the number) |
| Opt-in workflow | 1) At online checkout on https://wingorestaurants.com/order, an unticked checkbox: "📱 Text me Wing-O deals (max 2 a week). Reply STOP anytime. Msg & data rates may apply." The customer ticks it themselves. 2) On their rewards card page (https://wingorestaurants.com/pass), a switch "Text me Wing-O deals". 3) Texting WINGO to the number, advertised on in-store signs. Each new subscriber gets a confirmation text. Consent time, source and IP are stored. Privacy policy: https://wingorestaurants.com/privacy |
| Opt-in image URL | Upload a screenshot of the checkout with the box visible (take it on your phone at /order, after adding an item and opening checkout) |
| Sample message 1 | Wing-O: Friday 3 for $30: 27 wings, 3 flavours. Order: wingorestaurants.com/s/abc123 Reply STOP to opt out |
| Sample message 2 | Wing-O: Jets night! 99¢ wings at Dakota St till the final buzzer. Order: wingorestaurants.com/s/abc123 Reply STOP to opt out |
| Additional info | STOP, UNSUBSCRIBE, CANCEL, END, QUIT and ARRET opt out at once. HELP replies with contact info. Mobile numbers are never sold or shared. |

## 4. Connect replies (STOP / WINGO / HELP)
**Active numbers → (your number) → Messaging configuration → "A message comes in"** → **Webhook**, **HTTP POST**, URL:
```
https://wingorestaurants.com/api/sms/inbound
```
Save.

## 5. Add the keys in Railway (Variables)
| Name | Where to find it |
|---|---|
| `TWILIO_ACCOUNT_SID` | Twilio Console home page: "Account SID" (starts with AC) |
| `TWILIO_AUTH_TOKEN` | Same page: "Auth Token" (click Show) |
| `TWILIO_FROM` | Your toll-free number, written like `+18335550123` |

Railway redeploys by itself. Open **wingorestaurants.com/email-admin**: the **📱 Send a text** card shows "✅ Twilio connected".

## 6. Test before verification is approved
Use **Text me a test** on /email-admin with your own phone. Until the number is verified, texts to other people may be blocked or filtered by carriers.

## 7. Grow the list
- Checkout box and Sauce Pass switch: already live once this is merged.
- Table tents and receipts: **"Text WINGO to 1-8XX-XXX-XXXX for deals 🔥 (max 2/week)"**.

## Rules the system enforces
- Only people who opted in themselves get texts. Past customers are never texted automatically.
- 9 AM–9 PM Regina time only.
- Max 2 texts a week to the same people. The page refuses a third one.
- Every text starts with "Wing-O:" and ends with "Reply STOP to opt out".
- Anyone who replies STOP is removed at once and never texted again unless they rejoin themselves.
