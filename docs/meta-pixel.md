# Meta Pixel (Facebook and Instagram ads)

Turn it on: Railway > Variables > `META_PIXEL_ID` = the number from Meta Events Manager. Remove it to turn it off.

Sent to Meta: PageView, AddToCart, InitiateCheckout, Purchase (amount and order number), Lead (catering request).
Never sent: names, phones, emails, addresses. The pixel stays off on links carrying gift card codes or unknown tags.
Keep "Automatic advanced matching" off in Events Manager, so this stays true and matches the privacy page.
