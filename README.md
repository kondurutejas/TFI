# United TFI

**TFI Baagundali.** A fan community for Telugu cinema: dedicated hero clubhouses, live chat rooms, a Daily Battle poll, and head-to-head "Interval Fight" debates inspired by fan culture on X.

> Pick a side. Bring a scene. Challenge the take, respect the fan.

## Features

- **Fan clubs.** 9 featured clubhouses (Allu Arjun, Pawan Kalyan, Mahesh Babu, Jr NTR, Nani, Prabhas, Ram Charan, Vijay Deverakonda, Ravi Teja) plus a searchable directory of 26 more heroes, each with its own chat room.
- **Interval Fight Club.** Pick two heroes and a topic (`#EntryScene`, `#IntervalBang`, `#DialogueDelivery`, `#BirthdayDP`, `#ComebackPost`), choose your corner, and argue it out. Jr NTR vs. Ram Charan and Ram Charan vs. Jr NTR share one room.
- **Daily Battle.** A new poll every day at midnight IST. One vote per fan, changeable until the day ends.
- **Adda rooms.** A spoiler-free Cinema Adda and a separate Spoiler Room.
- **Private owner workspace.** Cloudflare Access authenticates the owner. Inside the site, fans get a random alias (e.g. `WhistleFan42`) they can rename. Only a hash of the session cookie is stored.
- **Fan accounts (optional).** A full-screen sign-in / sign-up at `/signin` and `/signup` with six hero posters to pick your favourite, email + password, Google and X. Accounts keep one fan identity across devices; signing up keeps the posts and votes you made as a guest. Profiles live at `/u/<handle>` (stats, recent posts, clubs) and `/settings` covers profile, email and password, connected accounts, preferences, sign-out and account deletion. Passwords are hashed with scrypt and only session hashes are stored.
- **Moderation.** Fans can delete their own posts or report others. Moderators review reports at `/mod`.
- **Social previews.** Each club and fight generates its own PNG share card.

## Tech stack

- **Node.js 22.13+** with **Express 5**
- **SQLite** through Node's built-in `node:sqlite` (no database server needed)
- Server-rendered HTML with a small vanilla JS file. No frontend framework or build step.
- `@resvg/resvg-js` to render the Open Graph share images
- Deployed on **Fly.io** (Docker)

## Getting started

```bash
cd TFI_Talks
npm install
npm run dev
```

The server listens on http://localhost:4321. Private routes return 503 until owner access is configured. For interactive development, put a private Access-protected hostname in front of the local origin. The SQLite database is created at `data/united-tfi.db` and migrations run automatically at startup.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the server and restart on file changes |
| `npm start` | Start the server |
| `npm test` | Run the end-to-end API and access tests |
| `npm run test:capacity` | Exercise a disposable loopback origin with 1–96 clients, 200 messages per room and a mix of owner and denied requests |
| `npm run migrate` | Apply pending database migrations manually |
| `npm run fetch-photos` | Download hero photos from Wikimedia Commons and re-check their licences |

### Environment variables

Private routes require all three Access settings in every environment.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4321` | Port to listen on |
| `BASE_URL` | `http://localhost:$PORT` | Public URL, used in links and share cards |
| `DATABASE_PATH` | `data/united-tfi.db` | SQLite file location |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | *(unset)* | Keep the data in Turso. `DATABASE_PATH` then holds only a local copy |
| `CLIENT_IP_HEADER` | *(unset)* | Header holding the visitor's IP. Only for hosts whose edge always overwrites it (`cf-connecting-ip` on Render) |
| `OWNER_EMAILS` | *(unset)* | Comma-separated Google-verified emails that can open `/mod` without a token |
| `MOD_TOKEN` | *(unset)* | Bearer token for the moderator queue. If unset, moderator API access is disabled |
| `ACCESS_ISSUER` | required | Exact HTTPS Cloudflare Access team origin |
| `ACCESS_AUDIENCE` | required | Access application audience tag |
| `ACCESS_OWNER_SUB` | required | Exact stable subject from the owner’s verified application token |
| `TRUST_PROXY` | *(unset)* | Set to `1` behind exactly one proxy (e.g. Fly.io) so rate limits use the real client IP |
| `NODE_ENV` | *(unset)* | `production` enables secure cookies, HSTS and aggregate request metrics |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | *(unset)* | Turns on “Continue with Google”. Redirect URI: `$BASE_URL/auth/google/callback` |
| `X_CLIENT_ID` / `X_CLIENT_SECRET` | *(unset)* | Turns on “Continue with X”. OAuth 2.0 app with scopes `users.read tweet.read`. Redirect URI: `$BASE_URL/auth/x/callback` |

Until the Google or X keys are set, those buttons send fans back to the sign-in screen with a note to use email instead.

## Project structure

```
src/
  server.js        Express app: routes, API, security headers
  views.js         HTML templates for every page
  accounts.js      Sign up / sign in, Google and X OAuth, sessions, profile and settings APIs
  db.js            SQLite connection and migration runner
  rooms.js         Room keys and validation (clubs, fights, adda)
  ratelimit.js     In-memory sliding-window rate limiter
  og.js            PNG social-preview cards
  portrait.js      SVG portraits for featured heroes
  data/heroes.js   Hero roster, topics, polls, limits, photo credits
public/            CSS, client JS, favicon, hero photos
migrations/        SQL migrations, applied in filename order
scripts/           Migration and photo-fetch helpers
test/              End-to-end API tests
```

To add a hero, topic or poll, edit `src/data/heroes.js`. Rooms are derived from that file, so no database changes are needed.

## Deploying to Render + Turso (free, no card)

`render.yaml` describes the site. Render's free disk is wiped on every restart, so the data lives in a [Turso](https://turso.tech) database and the server keeps a local copy for fast reads.

1. Create a Turso database and a read-write token.
2. In Render, choose **New > Blueprint** and pick this repository. Fill in the values it asks for.
3. Add `https://<your-site>.onrender.com/auth/google/callback` and `/auth/x/callback` to the Google and X apps.

Free sites sleep after 15 quiet minutes and take about a minute to wake.

## Deploying to Fly.io

```bash
fly launch --no-deploy          # change `app` in fly.toml if "united-tfi" is taken, and update BASE_URL
fly volumes create utfi_data --region bom --size 1
fly secrets set MOD_TOKEN=$(openssl rand -hex 32)
fly deploy
```

Use one Fly Machine with its mounted SQLite volume and one database connection. A second machine with its own volume would have different posts and votes.

### Private launch settings

1. Put a verified custom HTTPS hostname behind a Cloudflare Access self-hosted application covering the whole hostname. Use a single allow policy for the owner through a verified identity provider, require MFA and disable open enrollment and alternate login methods. Apply equivalent coverage and separate audiences to preview environments.
2. Set the three Access settings on Fly. Obtain the owner subject from a verified human application token. Set `BASE_URL` to the protected hostname and provision Fly TLS for the origin. Keep moderator and provider secrets outside the repository.
3. Bypass shared caching for the entire site and purge any previously public cache entries. The origin verifies Access assertions before all files and routes except the minimal health probe. An unsigned request directly to the Fly hostname is denied. There is no public storage service in the repository.
4. Configure edge rate limiting for unauthenticated traffic using the controls available on the account. Fly request concurrency is configured at 48 soft and 64 hard. Check Fly Metrics for CPU, RAM, latency, errors and bandwidth. The app also emits minute-level status counts, mean/max latency and resident memory to logs. Verify account allowances and volume headroom before any scaling change.
5. Before launch, verify real owner sign-in and MFA, rejection of a second account and signed-out access on the custom domain, default Fly hostname and every preview. Repeat against private images and APIs. The local test suite uses ephemeral signing keys.

## Security

- Strict Content Security Policy, `nosniff`, no framing, HSTS in production
- Write requests need a custom header plus same-origin checks (CSRF protection)
- Rate limits on posting, voting, reporting, renaming and moderator login
- Session tokens are never stored, only their SHA-256 hash
- Moderator token compared in constant time

## Photo credits

Hero photos come from Wikimedia Commons under Creative Commons licences. Authors and licences are listed in `PHOTOS` in `src/data/heroes.js`, and `npm run fetch-photos` re-checks each licence before downloading.

United TFI is an unofficial fan project and is not affiliated with any actor, studio or production house.

## Vercel

See [TFI deployment and data preservation](VERCEL.md) before linking or deploying.
