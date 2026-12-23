# Self-hosting OutDo

OutDo is a static site: build it with your own OAuth client IDs and serve
`dist/` from any static host (GitHub Pages, Netlify, your own server). Both
client IDs are public by nature — every single-page app ships them — but
use your own, so sign-in screens show your app and your quota.

You need two registrations: one in Microsoft Entra (to read To Do) and one
in Google Cloud (to write Google Tasks). Without the Google one, OutDo
still exports files; Google Tasks then shows as "not available yet".

Below, `<origin>` is where you serve OutDo, e.g. `https://you.github.io`,
and `<base>` is its path, e.g. `/outdo/` (or `/` at the root). For local
development both are `http://localhost:5173` and `/`.

## 1. Microsoft Entra app registration

1. Open the [Azure portal](https://portal.azure.com/) → **Microsoft Entra ID** →
   **App registrations** → **New registration**.
2. **Supported account types:** _Accounts in any organizational directory and
   personal Microsoft accounts_.
3. **Redirect URI:** platform **Single-page application (SPA)**, URI
   `<origin><base>redirect.html` (locally `http://localhost:5173/redirect.html`).
   Add one URI per place you serve OutDo.
4. **API permissions** → **Add a permission** → **Microsoft Graph** →
   **Delegated** → `Tasks.Read`. Nothing else: OutDo never writes to
   Microsoft To Do.
5. Copy **Application (client) ID** → `VITE_MS_CLIENT_ID`.

Work or school accounts may need an administrator to approve the app
(OutDo tells the user when that happens); personal accounts work at once.

## 2. Google Cloud OAuth client

1. In the [Google Cloud console](https://console.cloud.google.com/), create a
   project (or pick one).
2. **APIs & Services** → **Library** → enable **Google Tasks API**.
3. **Google Auth Platform** (OAuth consent screen): app name, support email,
   the scopes `openid`, `email` and `https://www.googleapis.com/auth/tasks`,
   and the links `<origin><base>privacy.html` (privacy policy) and
   `<origin><base>terms.html` (terms of service).
   While the app is in _Testing_, add your own Google account under **Test
   users**.
4. **Clients** → **Create client** → type **Web application**.
   **Authorized JavaScript origins:** `<origin>` (locally
   `http://localhost:5173`). No redirect URI is needed: OutDo uses Google
   Identity Services' token popup.
5. Copy **Client ID** → `VITE_GOOGLE_CLIENT_ID`.

`…/auth/tasks` is a _sensitive_ scope: a public instance used by people
outside your test users needs Google's OAuth app verification. Until then
Google shows an "unverified app" screen and caps the project at 100 users
for its whole lifetime. That is why the hosted site (outdo.krupni.com) runs
without a Google client ID and offers file export only. For yourself, a
family or a team, keep the app in _Testing_ and add everyone as a test user:
no verification is needed.

## 3. Build and serve

```bash
cp .env.example .env.local   # then fill in both client IDs
pnpm install
pnpm build                   # dist/ with the Content Security Policy
pnpm smoke                   # optional: first load makes only same-origin requests
```

For a sub-path build set `BASE_PATH`, e.g. `BASE_PATH=/outdo/ pnpm build`.
On GitHub Actions, set `VITE_MS_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` as
repository **variables**; the deploy workflow passes them to the build, so
forks never deploy with someone else's IDs. The Pages workflow runs only when
started by hand (Actions → Deploy to GitHub Pages → Run workflow); add a
`push` trigger in your fork if you want a deploy after every push.

**Docker.** The `Dockerfile` builds the site and serves it with nginx on port
80, at the root path (`BASE_PATH` is not supported there). Pass the values as
build arguments, because Vite puts them into the files at build time:

```bash
docker build \
  --build-arg VITE_MS_CLIENT_ID=<your-client-id> \
  --build-arg VITE_SITE_URL=https://todo.example.com \
  -t outdo .
docker run -p 8080:80 outdo
```

Put it behind a proxy that adds HTTPS: Microsoft sign-in works only over
HTTPS or on `localhost`.

**Visit statistics (optional).** To count page views with Cloudflare Web
Analytics (cookieless), add your site under Cloudflare → Web Analytics →
_Add a site_ (JS snippet, no DNS change), and set its token as the
repository variable `VITE_CF_ANALYTICS_TOKEN`. Without it the build has no
analytics and its CSP no Cloudflare origins (ADR 0014).

**Contact details.** `VITE_CONTACT_EMAIL` and `VITE_AUTHOR_URL` set the
email and website shown in the contact block, the footer and the legal
pages; without them the official ones are shown.

**Search and link previews.** Set `VITE_SITE_URL` to your site's public
origin, e.g. `VITE_SITE_URL=https://todo.example.com` (no path; the base
path comes from `BASE_PATH`). The build then adds canonical URLs, absolute
Open Graph image URLs, `sitemap.xml` and (at base path `/`) `robots.txt`.
Without it those are left out. The Pages workflow fills it in for
`<owner>.github.io` project pages; with a custom domain set the repository
variable `VITE_SITE_URL` yourself. The preview image and touch icon are rendered from
`scripts/assets/*.html`; change them and run `pnpm assets` to regenerate the
PNGs in `public/`.

**Custom (sub)domain on GitHub Pages**, e.g. `outdo.example.com`:

1. DNS: a `CNAME` record from the subdomain to `<owner>.github.io`.
2. Repository **Settings → Pages**: set the custom domain and tick
   _Enforce HTTPS_ (no `CNAME` file is needed with Actions deployments).
3. Repository variable `PAGES_BASE_PATH` = `/`, so the site is built for the
   root instead of `/<repo>/`.
4. Use the subdomain as `<origin>` with `<base>` = `/` in the two
   registrations above: Microsoft redirect URI
   `https://outdo.example.com/redirect.html`, Google JavaScript origin
   `https://outdo.example.com`.
5. Repository variable `VITE_SITE_URL` = `https://outdo.example.com`, for
   canonical URLs, link previews and the sitemap.

## What your instance talks to

The Content Security Policy in `csp.config.ts` allows only these origins
besides your own: `login.microsoftonline.com` and `graph.microsoft.com`
(Microsoft sign-in and To Do), `accounts.google.com` (Google sign-in script
and popup), `oauth2.googleapis.com` (revoking Google access on Disconnect),
`openidconnect.googleapis.com` (Google email and account id,
once after sign-in) and `tasks.googleapis.com` (Google Tasks). There is no
server of yours or ours in between.
