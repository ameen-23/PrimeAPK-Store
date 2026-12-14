# PrimeAPK Store: deploy from Android (Termux)

Wrangler does not run directly in Termux, so use Ubuntu inside Termux.
Install Termux from F-Droid.

## 1. Set up
    termux-setup-storage
    pkg update && pkg install -y proot-distro
    proot-distro install ubuntu
    proot-distro login ubuntu --bind /sdcard:/sdcard
Now inside Ubuntu:

    apt update && apt install -y curl unzip nano
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
    apt install -y nodejs
    cd ~ && unzip /sdcard/Download/PrimeAPK-Store.zip && cd PrimeAPK-Store
    npm install

## 2. Cloudflare (free account, no card)
    npx wrangler login
Open the printed link in your phone browser and allow access.

    npx wrangler d1 create primeapk --binding DB --update-config
    npx wrangler kv namespace create FILES --binding FILES --update-config
    npm run db
    npm run deploy
    npx wrangler secret put ADMIN_PASSWORD     # 12+ characters
    openssl rand -hex 32                       # copy the output
    npx wrangler secret put SESSION_SECRET     # paste it

Site: the workers.dev address shown by deploy. Admin: that address + /admin

## Ads
`nano public/ads.js`, paste codes, then `npm run deploy`.
For a direct link, paste an `<a href="YOUR_LINK">Sponsored</a>` in `ad-native`.

## Free plan limits (check Cloudflare for current figures)
- Files are stored in Workers KV in 20 MB parts: about 1 GB total, 900 MB per file here.
- R2 is not used because Cloudflare asks for a payment method to enable it.
- KV and D1 have daily read/write limits. New uploads can take a minute to appear everywhere.
- SHA1 is calculated on your phone for files up to 300 MB; larger files show none.
- The browser's download manager shows progress. Interrupted downloads restart from zero.
- Only upload apps you have the right to distribute.

## Local test
Create `.dev.vars` with ADMIN_PASSWORD=... and SESSION_SECRET=..., then
`npx wrangler d1 execute primeapk --local --file=schema.sql && npm run dev`

PrimeAPK Store deployment setup.
