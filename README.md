# United TFI

**TFI Baagundali.** A fan community for Telugu cinema: dedicated hero clubhouses, live chat rooms, a Daily Battle poll, and head-to-head "Interval Fight" debates inspired by fan culture on X.

> Pick a side. Bring a scene. Challenge the take, respect the fan.

## Features

- **Fan clubs.** 9 featured clubhouses (Allu Arjun, Pawan Kalyan, Mahesh Babu, Jr NTR, Nani, Prabhas, Ram Charan, Vijay Deverakonda, Ravi Teja) plus a searchable directory of 26 more heroes, each with its own chat room.
- **Interval Fight Club.** Pick two heroes and a topic (`#EntryScene`, `#IntervalBang`, `#DialogueDelivery`, `#BirthdayDP`, `#ComebackPost`), choose your corner, and argue it out. Jr NTR vs. Ram Charan and Ram Charan vs. Jr NTR share one room.
- **Daily Battle.** A new poll every day at midnight IST. One vote per fan, changeable until the day ends.
- **Adda rooms.** A spoiler-free Cinema Adda and a separate Spoiler Room.
- **Anonymous by default.** No sign-up. Fans get a random alias (e.g. `WhistleFan42`) they can rename. Only a hash of the session cookie is stored.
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

Open http://localhost:4321. The SQLite database is created at `data/united-tfi.db` and migrations run automatically at startup.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the server and restart on file changes |
| `npm start` | Start the server |
| `npm test` | Run the end-to-end API tests |
| `npm run migrate` | Apply pending database migrations manually |
| `npm run fetch-photos` | Download hero photos from Wikimedia Commons and re-check their licences |

### Environment variables

All are optional for local development.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4321` | Port to listen on |
| `BASE_URL` | `http://localhost:$PORT` | Public URL, used in links and share cards |
| `DATABASE_PATH` | `data/united-tfi.db` | SQLite file location |
| `MOD_TOKEN` | *(unset)* | Bearer token for the moderator queue. If unset, `/mod` is disabled |
| `PUBLIC_LAUNCH` | *(unset)* | Set to `1` to let search engines index the site |
| `TRUST_PROXY` | *(unset)* | Set to `1` behind exactly one proxy (e.g. Fly.io) so rate limits use the real client IP |
| `NODE_ENV` | *(unset)* | `production` enables secure cookies, HSTS and static caching |

## Project structure

```
src/
  server.js        Express app: routes, API, security headers
  views.js         HTML templates for every page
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

## Deploying to Fly.io

```bash
fly launch --no-deploy          # change `app` in fly.toml if "united-tfi" is taken, and update BASE_URL
fly volumes create utfi_data --region bom --size 1
fly secrets set MOD_TOKEN=$(openssl rand -hex 32)
fly deploy
```

Keep it to a single machine: SQLite and the in-memory rate limiter are single-instance. Uncomment `PUBLIC_LAUNCH = "1"` in `fly.toml` when you are ready for search engines.

## Security

- Strict Content Security Policy, `nosniff`, no framing, HSTS in production
- Write requests need a custom header plus same-origin checks (CSRF protection)
- Rate limits on posting, voting, reporting, renaming and moderator login
- Session tokens are never stored, only their SHA-256 hash
- Moderator token compared in constant time

## Photo credits

Hero photos come from Wikimedia Commons under Creative Commons licences. Authors and licences are listed in `PHOTOS` in `src/data/heroes.js`, and `npm run fetch-photos` re-checks each licence before downloading.

United TFI is an unofficial fan project and is not affiliated with any actor, studio or production house.
