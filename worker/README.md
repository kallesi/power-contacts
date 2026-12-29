# Automatic Google renewal

[Deploy the Worker to Cloudflare](https://deploy.workers.cloudflare.com/?url=https://github.com/kallesi/power-contacts)

Use your own Cloudflare account. The personal Worker runs on workers.dev and needs no database, cron job or paid binding. The app stays on GitHub Pages.

## 1. Check Google

Use the **same Web client and project** as your existing Drive vault. Follow the [Google setup](../README.md#set-up-google-sync-from-scratch) through step 5. In [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients), keep the authorized JavaScript origin `https://kallesi.github.io`. The Google popup uses that origin. There is no Worker callback to register. Obtain the Web client secret from your original download or create a new secret for the same client. Do not remove a secret used by another app.

For external apps, [Audience](https://console.cloud.google.com/auth/audience) → **In production** avoids the [seven-day refresh token expiry in Testing](https://developers.google.com/identity/protocols/oauth2#expiration). Publishing changes the OAuth audience. Review Google's requirements and any unverified-app warning before switching. The Worker independently checks your verified Google email.

## 2. Deploy once

Use the deployment link above. Configure the following as **encrypted Worker secrets** when prompted or in Cloudflare → Workers & Pages → power-contacts-auth → Settings → Variables and Secrets. Never put secrets into source files, frontend variables, chat or build logs.

| Secret | Value |
| --- | --- |
| GOOGLE_CLIENT_ID | Existing Web client ID ending in .apps.googleusercontent.com |
| GOOGLE_CLIENT_SECRET | Matching Google Web client secret |
| OWNER_EMAIL | Your primary Google account email, not an alias |
| SESSION_KEY | A new random key generated locally with `openssl rand -base64 32`. Keep it unchanged across deployments. |

Alternatively, from the repository root, use Node 24 and run the following. Enter values only at Wrangler's secret prompts.

```sh
npx wrangler@4 login
npx wrangler@4 secret put GOOGLE_CLIENT_ID
npx wrangler@4 secret put GOOGLE_CLIENT_SECRET
npx wrangler@4 secret put OWNER_EMAIL
npx wrangler@4 secret put SESSION_KEY
npx wrangler@4 deploy
```

The first secret upload may ask to create the Worker. Keep APP_ORIGIN in wrangler.jsonc set to the exact Pages origin with no path or trailing slash. If you fork, update that value and the Google JavaScript origin together.

## 3. Connect each device

In [Power Contacts](https://kallesi.github.io/power-contacts/) select **Settings → Update app** and unlock. Under **Settings → Google connection settings**, keep your client ID, paste your own deployed HTTPS workers.dev URL and save. Choose **Sign in with Google** and approve both permissions once. Look for **Automatic renewal enabled** after sync. Repeat on each device. Leave the Worker field blank to use short sessions.

The Worker exchanges a popup code for Google credentials. It returns a short-lived access token and an encrypted renewal ticket. The app encrypts both again with the vault key on that device. No Google client secret or raw refresh token reaches the PWA. Contacts and Drive requests still go directly to Google. A ticket is a bearer credential. Protect your device, origin, Worker and deployment access. Do not log request or response bodies.

Renewal happens on demand during sync or Google operations while unlocked. Offline unlock still works. Signing out clears this device's stored session. To invalidate all tickets, rotate SESSION_KEY. To revoke the Google grant, use [Google account connections](https://myaccount.google.com/connections). Revocation, long inactivity or account policy can require reconnection. If Google omits a refresh token, remove the existing app grant and reconnect on all devices.

Run `npm test` for Worker tests and `npm run build` then `WORKER_TEST=1 python tests/google.py` for the simulated two-hour renewal, restart and update checks.
