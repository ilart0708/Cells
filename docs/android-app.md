# CELLS Android app (Capacitor)

The Android app is the same Vue app, packaged with Capacitor. The website on Netlify is not affected: it keeps
its cookie login and its `/api` proxy. The app is built separately (`npm run build:native`) and calls the backend directly.

App ID: `com.cells.app` (permanent once published on Google Play). App name: `CELLS`.

## Status (24 November 2026)

| Done and tested on a real phone | Not done yet |
| --- | --- |
| Starts, shows login, logs in against the Render backend (native sign-in mode) | Rate-limiter check on the live backend, for the website and the app (section 8) |
| Saved login survives closing the app | Launcher icon and splash screen (section 6), transparent notification icon |
| Phone registers its Firebase token with the backend | |
| Real push notification arrives (Firebase sender on Render, `PUSH_ENABLED=true`) | Signed release bundle, Play Console account, privacy policy (section 7) |
| App backups switched off (`android:allowBackup="false"`) | Real SMTP email (needs your own domain), Android App Links for invitation links |

If you are picking this project up in a new session: the repo, `CELLS - Development Roadmap`, and the product documentation
in the Claude Project are the source of truth. This file is the Android and push part.

## How the app differs from the website

| | Website (Netlify) | Android app |
| --- | --- | --- |
| Pages come from | Netlify | Bundled inside the app (`https://localhost`) |
| API address | `/api` on the same site | `VITE_API_BASE_URL` in `frontend/.env.native` (the Render backend) |
| Refresh token | httpOnly cookie | Android Keystore (secure storage), sent in the request body |
| Request header | none | `X-Client-Type: native` |
| Push notifications | none | Firebase Cloud Messaging |

## 1. Prerequisites (Windows)

- Node.js 22 or newer (you already have it).
- Android Studio, version 2025.2.1 or newer. In its SDK Manager install an SDK Platform for API 24 or later
  (and the latest stable one for building). Android Studio brings its own JDK.
- Deploy the backend changes first (CORS and native sign-in) to Render. The app cannot log in against an older backend.

## Before you deploy: check CORS on your own computer

Run the backend locally with the rate limiter switched on, then run these checks. Use `curl.exe` in PowerShell
(plain `curl` there is a different command). Replace `http://localhost:8080` with your Render address to repeat
them after deploying.

```powershell
$env:APP_RATE_LIMIT_ENABLED = "true"   # then start the backend from the same window
```

Create a file `login.json` containing `{"email":"nobody@example.com","password":"wrong-password"}`.

| # | Check | Command | You should see |
| --- | --- | --- | --- |
| 1 | The app may call the API | `curl.exe -i -X OPTIONS http://localhost:8080/api/v1/auth/login -H "Origin: https://localhost" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type,x-client-type"` | 200, `Access-Control-Allow-Origin: https://localhost`, and `x-client-type` in `Access-Control-Allow-Headers`. No `Access-Control-Allow-Credentials` |
| 2 | Other sites may not | the same command with `-H "Origin: https://evil.example"` | 403 `Invalid CORS request` |
| 3 | The website works, and cannot ask for the refresh token | `curl.exe -i -X POST http://localhost:8080/api/v1/auth/login -H "Origin: http://localhost:5173" -H "X-Client-Type: native" -H "Content-Type: application/json" --data "@login.json"` with a REAL account in the file | 200, `Set-Cookie` present and no `refreshToken` in the body. (Locally the website origin is `http://localhost:5173`; against Render use `https://cells-alliance.netlify.app`, which is your `APP_FRONTEND_URL`.) A 403 `Invalid CORS request` here is the bug where the website's own login is refused |
| 4 | The app does get it | the same with `-H "Origin: https://localhost"` | `refreshToken` in the body and no `Set-Cookie` |
| 5 | Too many attempts is readable by the app | send check 4's request with the wrong password 11 times in one minute | the 11th is 429 and has `Access-Control-Allow-Origin: https://localhost`, `Retry-After`, and `Access-Control-Expose-Headers: Retry-After` |

Check 5 is the one that failed before this fix: the 429 had no CORS headers, so the app showed a vague network error
instead of "Too many attempts. Please wait N seconds."

## 2. Install and create the Android project (already done in this repo)

The Android project is already committed in `frontend/android/`. On a new machine you only need to run `npm install`
inside `frontend`, then continue with step 3 (Firebase file) and step 4 (Run). Do not run `npx cap add android` again:
it complains that the folder exists.

Only if you ever have to recreate the project from nothing, run in PowerShell, inside the `frontend` folder:

```powershell
npm install @capacitor/core @capacitor/android @capacitor/push-notifications @aparajita/capacitor-secure-storage
npm install -D @capacitor/cli
npm run build:native
npx cap add android
npx cap sync android
```

`npm install` also updates `package.json` and `package-lock.json`: commit both. Commit the new `frontend/android/`
folder too (Capacitor adds its own `.gitignore` inside it).

## 3. Firebase (needed for push notifications)

Push has two halves and **two separate switches**:

| Half | Switch | Where |
| --- | --- | --- |
| The phone asks for permission and registers with Firebase | `VITE_PUSH_ENABLED=true` at build time | `frontend/.env.native.local` (ignored by Git) |
| The server sends pushes | `PUSH_ENABLED=true` and `FIREBASE_CREDENTIALS_BASE64` | Render environment |

### The phone side

1. Open the Firebase console, create a project (this one is called `cells`).
2. Add an **Android app** to it. The package name must be exactly `com.cells.app`.
3. Download `google-services.json` and put it in `frontend/android/app/`. It is ignored by Git, so on a new machine
   download it again (Project settings, Your apps). Keep it out of public screenshots.
4. Put `VITE_PUSH_ENABLED=true` in `frontend/.env.native.local`.
5. Run `npm run cap:sync`, then Run in Android Studio.

Turning the switch on **without** `google-services.json` crashes the app right after login. With the switch off (the default)
the app never asks for notification permission and never registers a phone.

### The server side

1. Firebase console, Project settings, Service accounts, **Generate new private key**. Save the `.json` file outside the
   project folder (for example `C:\Users\<you>\Secrets\`). It is a password: anyone who has it can send notifications as the app.
2. Turn it into one line and copy it (PowerShell): `Set-Clipboard ([Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\key.json")))`
3. In Render, Environment: `FIREBASE_CREDENTIALS_BASE64` = the pasted text, and `PUSH_ENABLED` = `true`. Save (this redeploys).
4. In the Render log after the deploy look for `Firebase push sender is ready.` If you see
   `Firebase credentials could not be loaded` the variable was pasted wrongly. The backend still starts, but only logs pushes.
5. To check on your own computer first: set `$env:FIREBASE_CREDENTIALS_BASE64` in PowerShell, run the backend, and look for the same line.
   Remove the variable from that window afterwards (`Remove-Item Env:FIREBASE_CREDENTIALS_BASE64`).

Never paste the key, its base64 text, or the file contents into a chat, an issue, or Git.

### Testing a push

1. Log in on the phone as a member of a room, allow notifications, then close the app.
2. On the website, log in as that room's leader and create a devotion dated today. The members get a "new devotion" push.
3. If nothing arrives:

```sql
select type, status, attempts, push_sent_at, last_error from notifications order by id desc limit 5;
select user_id, platform, left(token, 12) as token_start, last_seen_at from device_tokens order by id desc;
```

No `device_tokens` row: the phone did not register (log out and in again; check `VITE_PUSH_ENABLED` and `google-services.json`).
A row stuck at `PENDING` or `FAILED`: read `last_error` and the Render log. "no Firebase sender is installed" means the
credentials variable was not read. "Firebase could not deliver one push: <code>" is Firebase's own reason.

Known limit: if a person has two phones and one push fails temporarily, the retry sends to both again, so the phone that worked
gets a duplicate. Fixing it needs per-phone delivery tracking.

## 4. Run it

```powershell
npm run cap:sync
npm run cap:open
```

In Android Studio press Run. Use either:
- a real phone with USB debugging turned on, or
- an emulator using a **Google Play** system image (needed later for push).

Android Studio's Gradle sync can take several minutes the first time.

After every change to the Vue code run `npm run cap:sync` again, then Run.

The story-sharing feature added `@capacitor/filesystem` and `@capacitor/share`: run `npm install` once (commit the updated lockfile) before `npm run cap:sync`, and raise `versionCode`. The QR code on a story opens `VITE_PUBLIC_SITE_URL` (in `.env.native`).

## 5. Check that it works

1. Log in on the phone with a member account. You should land on the member home.
2. Close the app completely and open it again. You should still be logged in (the saved refresh token).
3. Only if the phone was built with `VITE_PUSH_ENABLED=true` (section 3): allow notifications when Android asks.
4. Same condition: in the database, confirm the phone registered:

```sql
select user_id, platform, left(token, 12) as token_start, last_seen_at from device_tokens order by id desc;
```

5. Log out in the app. That row should disappear.

If login fails with "Cannot reach the server": that text appears whenever the browser engine gets no usable answer at all,
which means a failed CORS check, DNS, TLS or no connection. It does **not** mean the server is down, and a real server
answer (401, 403, 429, 500) would show the server's own message instead. Work through this:

1. The backend on Render is older than the CORS change. Run the preflight check from "Before you deploy" against the Render
   address. If the answer has no `Access-Control-Allow-Origin`, the deployed backend is out of date.
2. `VITE_API_BASE_URL` is wrong (check `frontend/.env.native`, then `npm run cap:sync`).
3. Read the real error: connect the phone by USB, open `chrome://inspect/#devices` in Chrome, click **inspect** on the CELLS
   WebView, and look at the Console ("blocked by CORS policy ...") and the Network tab (the `OPTIONS` request and its status).

## 6. App icon and splash screen

Capacitor needs one square icon of 1024 x 1024 pixels (your current icons stop at 512, so export a larger one).

```powershell
npm install -D @capacitor/assets
# put icon-only.png (1024x1024), icon-foreground.png, icon-background.png and splash.png (2732x2732) in frontend/assets/
npx capacitor-assets generate --android
```

Use the navy `#0E2250` as the background colour and keep the gold dot or wordmark inside the centre 66% of the foreground
(Android crops icons into circles and rounded squares).

## 7. Publishing to Google Play (overview)

Check each point in the Play Console, because Google changes these rules.

1. Create a Google Play developer account (one-time registration fee).
2. Build a signed **App Bundle (.aab)**: Android Studio, Build, Generate Signed App Bundle. Create the upload keystore once,
   **back it up outside the repo and never lose it**, and never commit it.
3. Raise `versionCode` in `frontend/android/app/build.gradle` for every upload.
4. Fill in the store listing, content rating, and the Data safety form. CELLS stores names, emails, and members' written
   reflections, so say so.
5. A public **privacy policy URL** is required. Say what you store, who can read it (leader and room members, not pastors or
   admins by default), and how a person can ask for deletion.
6. New personal developer accounts have had to run a closed test with a minimum number of testers for a minimum period before
   production access. Check the current requirement in the Play Console.
7. Make sure the app's target API level meets Google's current minimum for new apps.

## 8. Production checklist

### Backend on Render
- Rate limiter: `APP_RATE_LIMIT_CLIENT_IP_HEADER=CF-Connecting-IP` (see the check below). Leave `APP_RATE_LIMIT_DEBUG` unset.
- Required variables: `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `JWT_SECRET` (long and random),
  `APP_FRONTEND_URL`, and `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` for the first administrator.
- Leave `CORS_ALLOWED_ORIGINS` unset, or set it to exactly `https://localhost,capacitor://localhost` (the production default).
  Never use a wildcard. If you ever give the app a custom host, change it here and in `capacitor.config.json` together.
- Push: `PUSH_ENABLED=true` and `FIREBASE_CREDENTIALS_BASE64` (section 3). `MAIL_ENABLED` stays `false` until a real SMTP provider
  and your own domain exist.
- **Check how the rate limiter sees visitors.** Logins and invitation accepts are limited to 10 per minute per client address.
  If the host hides the real address, everyone shares one budget and ten people logging in within a minute lock the others out.
  There are two paths to test, because they reach Render differently: the website goes through Netlify's proxy, the app goes direct.

  Create `login.json` containing `{"email":"nobody@example.com","password":"wrong-password"}`, then run this in PowerShell.
  It sends 12 wrong logins and prints the status of each (use the Netlify address for the website path, the Render address for the app path):

  ```powershell
  $url = "https://cells-alliance.netlify.app/api/v1/auth/login"   # second run: https://cells-d3m6.onrender.com/api/v1/auth/login
  1..12 | ForEach-Object { "$_ : " + (curl.exe -s -o NUL -w "%{http_code}" -X POST $url -H "Content-Type: application/json" --data "@login.json") }
  ```

  1. On your normal network you should see 401 for the first 10 and 429 from the 11th (the first request can be slow if Render is waking up).
  2. Within the same minute, turn on your phone's hotspot (or use mobile data), connect the computer to it, and send just 2 or 3 of the same requests.
     You should get **401, not 429**. A 429 means the second network shares the first one's budget: the server is not seeing real client addresses.
  3. Wait a minute between runs. Running it only sends wrong logins for a made-up email; it does not lock a real account.

  If the second network gets 429 on a path, set `APP_RATE_LIMIT_CLIENT_IP_HEADER` on Render to the header that host documents for the
  real client address, and repeat. Send the result to your Claude session to pick the header.

  **Result of the check on 24 Nov 2026 (Render behind Cloudflare, website behind Netlify):**

  | Path | `remoteAddr` | Header with the visitor's own address |
  | --- | --- | --- |
  | App, straight to Render | a Cloudflare address that changes on every request | `CF-Connecting-IP` (same on every request, set by Cloudflare) |
  | Website, through Netlify | a Cloudflare address that changes on every request | `X-Nf-Client-Connection-Ip` (set by Netlify). `CF-Connecting-IP` there is a Netlify server address that changes |

  So set `APP_RATE_LIMIT_CLIENT_IP_HEADER=CF-Connecting-IP` on Render: the app path is then limited per visitor. The website path stays
  effectively unlimited until the backend verifies Netlify's signed proxy header (`x-nf-sign`) and only then trusts
  `X-Nf-Client-Connection-Ip`. Do not set `X-Nf-Client-Connection-Ip` as the header on its own: on the direct path anyone can write it.

  **Website path fix (signed proxy):** `frontend/netlify.toml` marks the `/api/*` rule `signed = "CELLS_PROXY_SIGN_SECRET"`, so Netlify adds an
  `x-nf-sign` header (JWS, HMAC HS256, claims `iss=netlify` and `exp`). Set the same long random value in Netlify (variable
  `CELLS_PROXY_SIGN_SECRET`, scope including Runtime) and in Render (`APP_RATE_LIMIT_NETLIFY_SIGN_SECRET`). The backend then trusts
  `X-Nf-Client-Connection-Ip` only when the signature verifies; otherwise it behaves as before. Set the Netlify variable **before** deploying the change.

  **If there is no 429 at all** (checked on 24 Nov 2026: 12 wrong logins in a row all returned 401, through Netlify and directly to
  Render), the limiter is not seeing one stable address per visitor. First check that Render's Environment has no
  `APP_RATE_LIMIT_ENABLED=false`. Then find out which header carries the real address:

  1. In Render set `APP_RATE_LIMIT_DEBUG=true` and let it redeploy.
  2. Send 3 wrong logins through the website (`$url` = the Netlify address) and 3 directly (`$url` = the Render address).
  3. In the Render log, find the lines starting `Rate-limit debug:`. Each shows `remoteAddr` and the candidate headers
     (`x-forwarded-for`, `cf-connecting-ip`, `true-client-ip`, `x-nf-client-connection-ip`, `x-real-ip`).
  4. Pick the header that holds your own address (it must be the same on all 3 requests of a path), set it as
     `APP_RATE_LIMIT_CLIENT_IP_HEADER`, then **remove `APP_RATE_LIMIT_DEBUG`**: the log contains visitors' addresses.
  Never use a header a visitor can write themselves (such as the first entry of `x-forwarded-for`): a guesser could change it on
  every attempt and the limit would mean nothing.

### Android project (edit these files after `npx cap add android`)
1. Done: `android/app/src/main/AndroidManifest.xml` has `android:allowBackup="false"` in the `<application ...>` tag.
   Android would otherwise copy the app's stored data to Google Drive backups, and a restored copy cannot decrypt
   the saved login on a new phone.
2. Do not add `android:usesCleartextTraffic="true"` and keep `server.url` and `server.cleartext` out of
   `capacitor.config.json` (they are not there now). The release app must only talk HTTPS.
3. `android/app/build.gradle`: leave `minifyEnabled false` for the first release (turning on code shrinking can break plugins
   unless you add rules). Raise `versionCode` for every upload and set `versionName`.
4. Check that `android/app/google-services.json` was downloaded for package `com.cells.app`.
5. Test the real thing before you publish: build the signed bundle, upload it to a Play **Internal testing** track,
   install it from the Play Store on a phone, and log in, restart, log out, and receive a notification there.
6. Keep the upload keystore and its passwords in a password manager, and never in the repository.

### Later, not blocking the first release
- Invitation and story links opening in the app: done, see "Open links in the app" below.
- A transparent notification icon (without it Android shows a white square for the small icon).
- A refresh-token reuse alert and audit log (Phase 10 of the roadmap).
- Per-phone push delivery tracking (see "Known limit" in section 3).
- A GitHub Dependabot alert (1 moderate) is open on the default branch. Check it before the first release.

## Open links in the app (Android App Links)

Scanning an invitation QR code or tapping an invitation or story link (`https://cells-alliance.netlify.app/accept-invitation#token=...`
or `/s/...`) opens the CELLS app when it is installed, and the website when it is not. No custom domain is needed: the
check file is served by the Netlify site itself.

How it works: `AndroidManifest.xml` claims those two paths with `android:autoVerify="true"`; Android checks
`https://cells-alliance.netlify.app/.well-known/assetlinks.json` (in `frontend/public/.well-known/`); `src/services/deepLinks.js`
turns the opened address into an in-app route and keeps the `#token=` part.

**One-time owner step: put the real fingerprint in `assetlinks.json`.**
1. Play Console, your app, Test and release, App integrity (App signing): copy the **SHA-256 certificate fingerprint** of the
   *App signing key certificate*. Apps installed from Play are signed with this key, not your upload key.
2. Replace `REPLACE_WITH_PLAY_APP_SIGNING_SHA256_FINGERPRINT` with it (format `AB:CD:...`, 32 pairs). To also verify builds
   you install directly from Android Studio, add a second line with your upload or debug key fingerprint.
3. Publish the frontend on Netlify, then open `https://cells-alliance.netlify.app/.well-known/assetlinks.json` in a browser: it must show the JSON.
4. Run `npm install` (adds `@capacitor/app` to the lock file), `npm run build:native`, `npm run cap:sync`, raise `versionCode`, rebuild and upload.
5. On the phone: install from Play, then open an invitation link (message it to yourself). It should open CELLS directly.
   If it still opens the browser: Settings, Apps, CELLS, Open by default, make sure `cells-alliance.netlify.app` is allowed.
   Android checks the file when the app is installed or updated, and it can take a few minutes.

## 9. Troubleshooting: white screen on the phone

A white screen means the page loaded but the Vue app did not start. Since the startup fix, the app shows
"CELLS could not start" with the reason on screen instead. If you still see only white, work through this in order.

1. **Read the real error (fastest).** Connect the phone by USB with USB debugging on. Open `chrome://inspect/#devices` in
   Chrome on your computer, find the CELLS WebView under your phone, click **inspect**, and open the **Console** tab.
   The red error there names the cause. Also check the **Network** tab for red requests.
2. **Rebuild and re-sync.** The phone runs the copy of the website stored inside the Android project, not your latest code.
   After any code change, run `npm run cap:sync`, then Run again in Android Studio. Confirm that
   `frontend/android/app/src/main/assets/public/index.html` exists and was just updated.
3. **Use the native build.** `npm run build` (the website build) calls `/api` on the phone itself and cannot work.
   `npm run cap:sync` already runs `build:native`.
4. **Old WebView.** The app needs a reasonably recent "Android System WebView" and Chrome. On an old phone or an
   emulator image, update both in the Play Store (or use an emulator image with the Google Play logo). A script the
   engine cannot read gives exactly this blank screen.
5. **Slow server.** With a saved login the app waits up to 6 seconds for the server (Render's free tier can need a
   minute to wake), then shows the login page and finishes in the background.
6. **Cleared by a fresh start.** Uninstall the app from the phone and run it again from Android Studio, to rule out
   leftovers from an earlier install.
