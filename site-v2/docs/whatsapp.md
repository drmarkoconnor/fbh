# WhatsApp for Flax Bourton Hub

## What visitors can do now

Hirers use WhatsApp messages for problems during a hire. The Help on the day link appears in the header and the arrival guide. Nobody is promised an immediate response. For immediate danger, call 999. Booking enquiries in advance still have a separate email route.

Use the public [WhatsApp Business short link](https://faq.whatsapp.com/502291734918768) from **Tools → Short link → Copy link**. Keep the phone number out of the site, the PDF, QR images, examples and link destinations. Never publish a private group invite. A short link does not guarantee that WhatsApp itself will hide the business phone number in a chat.

The `whatsappUrl` setting in `src/_data/site.json` must be a Business short link. The same destination is encoded in the contact QR and both pages of the arrival PDF. Replace all three together if the short link changes.

```html
<a href="https://wa.me/message/FPPQW4O6NWC5D1" target="_blank" rel="noopener noreferrer">Message on WhatsApp</a>
```

The WhatsApp website discards the optional text query on this Business link. FAQ and quote links open an editable message locally. The visitor chooses **Copy message**, opens WhatsApp and pastes the wording before sending. The Help on the day button opens WhatsApp directly. No messages are submitted automatically.

## Shortcuts for the bookings team

On the Hub phone, open **WhatsApp Business → Tools → Greeting message**. Choose a small test audience first. The [automatic greeting](https://faq.whatsapp.com/501866148528310/?cms_platform=iphone) normally goes to new conversations and after 14 days of inactivity.

> Hello! Thanks for contacting Flax Bourton Hub. If you need help during your hire, message us here with your name, booking time and the problem. Please leave out access codes. Check dates at https://flaxbourtonhub.org/hire/availability/ or find answers at https://flaxbourtonhub.org/faqs/ . For a hire enquiry, please message us with the date, times, event and approximate numbers.

In **Tools → Quick replies → +**, save each message with its shortcut. Type **/** in a chat to choose, edit and send a [quick reply](https://faq.whatsapp.com/1791149784551042/?cms_platform=iphone). The team selects these manually.

**/book**

> See available times and request a booking at https://flaxbourtonhub.org/hire/availability/ . Please include setup and clearing time. Wait for confirmation before making firm plans.

**/chairs**

> There are 45 chairs in the hall. Please ask in advance for extras or round tables. See https://flaxbourtonhub.org/hire/facilities-and-equipment/

**/music**

> Music must finish by 11 pm. You can connect to the sound system by Bluetooth or cable. See https://flaxbourtonhub.org/guides/

**/outside**

> Hiring the hall doesn’t reserve the pitch or wider field. Please tell us where you want to set up and what you plan to bring so we can check. See https://flaxbourtonhub.org/hire/layout-and-outdoor-spaces/

## Optional trial of automatic replies inside WhatsApp

**Leave the existing phone account in place.** First use a separate [Meta Cloud API test number](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started) with consenting testers. It has its own chat, separate from the Hub button above. The trial function runs only in Netlify deploy previews and branch deploys. Merging into the production branch cannot enable it.

To keep the phone app on the same number later, investigate [Meta’s coexistence route](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users) with an eligible solution partner or technology provider. Confirm webhook compatibility, costs and data handling first. Onboarding unlinks companion devices, which may need pairing again, and changes features such as broadcast lists. The trial does not migrate a number, sync chat history or implement provider onboarding.

1. In [Meta’s App Dashboard](https://developers.facebook.com/apps), create a WhatsApp app for the trial. Add a test recipient, copy the test phone number ID and WhatsApp business account ID, and generate a messaging token with `whatsapp_business_messaging` access. A dashboard test token expires. Use a dedicated system user for a longer trial.
2. In Netlify **Project configuration → Environment variables**, restrict the settings below to **Functions** on the trusted preview branch. Keep tokens, the app secret and tester numbers out of source control, chat, build logs and untrusted previews. Initially leave replies disabled. Redeploy the preview after changing the settings.
3. In the trial app’s **WhatsApp → Configuration**, use the stable preview URL followed by `/.netlify/functions/whatsapp` as the callback. Enter the same verification token. Select **Verify and save**, subscribe to **messages**, and confirm the trial app is [subscribed to the test account](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/subscribed_apps). Do not replace another service’s callback.
4. Set `WA_AUTOREPLY_ENABLED` to `true` and redeploy the preview. From a listed phone, send “How many chairs are there?” to the test number. Expect a reply with the equipment guide. Try “Can we take tables outside?” and expect a referral to bookings. Confirm other numbers receive no automated answer. For a clean stop, unsubscribe the test app, disable the flag, redeploy and revoke the test credentials.

| Setting | Value |
| --- | --- |
| `WA_VERIFY_TOKEN` | A new random verification string shared only with Meta |
| `WA_APP_SECRET` | App secret from Meta’s app settings, used to verify signed requests |
| `WA_BUSINESS_ACCOUNT_ID` | Numeric WhatsApp business account ID for the trial |
| `WA_PHONE_NUMBER_ID` | Meta’s numeric phone number ID, distinct from the dialling number |
| `WA_ACCESS_TOKEN` | Test app access token authorised for the selected number |
| `WA_TEST_NUMBERS` | Comma-separated international phone numbers of consenting testers, digits only |
| `WA_AUTOREPLY_ENABLED` | Only the literal value `true` enables sends |
| `WA_GRAPH_VERSION` | Optional Graph API version, defaults to `v27.0` |

The function checks [Meta’s request signature](https://developers.facebook.com/docs/graph-api/webhooks/getting-started) before reading a [message](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages). It accepts recent one-to-one text from listed numbers only, skips delivery receipts and ignores events older than 15 minutes. It returns the website’s curated answer and published guide links, or the bookings email for individual review. The visitor must email the team to follow up. The function never confirms a booking or creates a support ticket.

Netlify Blobs stores a keyed digest of each handled message ID and a marker in `hub-whatsapp-preview-receipts` to prevent repeated answers across preview deployments. The function does not log or store the conversation, incoming phone number or message text. If delivery times out, check the inbox before retrying manually. Review and clear the trial markers after the test app is disconnected.

Run `node --test test/whatsapp.test.mjs` in `site-v2` to check the webhook with mock requests and no live messages.
