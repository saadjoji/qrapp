# Noor Quran — scheduled prayer notifications

This service sends a OneSignal web push at each selected prayer time even when the PWA page is closed. It runs on Cloudflare Workers + D1; no OneSignal REST key is placed in the browser or GitHub Pages.

## Important behavior

- Push delivery is a notification from the operating system/browser. Browsers do **not** reliably allow a web push to autoplay the selected full Adhan MP3 while the app is closed. The notification can have the device's normal notification sound; opening it takes the user to Noor Quran.
- The user must grant browser notification permission and subscribe to OneSignal on each device.
- Location is sent only after the user has chosen GPS in the app. The service stores coordinates, timezone, selected prayers and the OneSignal subscription ID.
- Prayer times are requested from AlAdhan once per user per local day. Algeria uses method 19, matching the app's current setting.
- Delivery is attempted during a three-minute window after the scheduled time, and successful sends are recorded to avoid duplicates.
- Push delivery still depends on browser, operating-system and network settings. Battery restrictions or disabled notifications can delay or block it.

## 1. Create the Cloudflare D1 database

Install Wrangler and sign in to Cloudflare:

```sh
npm install -g wrangler
wrangler login
cd v2/backend/prayer-push
wrangler d1 create noor-quran-prayer-db
```

Copy the returned database ID into `wrangler.toml`, replacing `REPLACE_WITH_D1_DATABASE_ID`.

Create the tables:

```sh
wrangler d1 execute noor-quran-prayer-db --remote --file=schema.sql
```

## 2. Add the OneSignal REST API key as a secret

In OneSignal, open the Noor Quran app's Keys & IDs settings and create/copy an App API Key (not an Organization API Key). Do not paste it into chat and do not add it to the repository.

From this directory, run:

```sh
wrangler secret put ONESIGNAL_REST_API_KEY
```

Paste the key only into Wrangler's secure terminal prompt.

## 3. Deploy

```sh
wrangler deploy
```

Cloudflare will return a Worker URL similar to:

`https://noor-quran-prayer-push.<your-account>.workers.dev`

Check:

`https://noor-quran-prayer-push.<your-account>.workers.dev/health`

It should return `{"ok":true,"service":"noor-quran-prayer-push"}`.

The one-minute Cron Trigger is declared in `wrangler.toml`.

## 4. Connect the PWA

Set the deployed Worker base URL in the PWA's push configuration (the app-side integration uses `/register` and `/unregister`). Do not put the OneSignal REST API key in `app.js`, HTML, or any public file.

The app should register only after the user has:
1. granted notification permission,
2. opted into OneSignal push,
3. allowed GPS location sharing for prayer reminders.

If the user turns reminders off, update the registration with `enabled: false`; if they unsubscribe, call `/unregister`.

## 5. Verify

- Subscribe one test device in Chrome.
- Allow location and enable prayer reminders.
- Check the Worker logs in Cloudflare and the device's notification permission.
- For an end-to-end test, temporarily test against a near-future time in a non-production test row or use a dedicated test endpoint. Do not alter a real user's prayer times.
