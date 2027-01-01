import { html, raw } from './html.js';
import { DIRECTORY, HEROES, HERO_BY_SLUG, TOPICS, ADDA_ROOMS, TICKER, HISTORY, LIMITS, PHOTOS, JOIN_PHOTOS, photoPageUrl } from './data/heroes.js';
const FEATURED = HEROES.filter(h => h.featured);
import { fightPath, parseRoom } from './rooms.js';
import { ACCOUNT_LIMITS } from './accounts.js';

export const ASSET_V = '12';
const RULE = 'Challenge the take. Respect the fan.';
const heroStyle = (h) => h.palette ? `--hero:${h.palette.base};--hero-deep:${h.palette.deep};--hero-light:${h.palette.light}` : '';

export function layout({ title, description, path, base, image, body, bodyClass = '', user = null, owner = false, bare = false }) {
  const classes = [bodyClass, user?.reduce_motion ? 'calm' : '', user?.blur_spoilers ? 'blur-spoilers' : ''].filter(Boolean).join(' ');
  const url = base + path;
  const img = image ? base + image : base + '/og/home.png';
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="United TFI">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${img}">
<meta name="theme-color" content="#efe4cf">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,700;0,9..144,900;1,9..144,400&family=DM+Sans:wght@400;500;700&family=Noto+Sans+Telugu:wght@400;600&display=swap">
<link rel="stylesheet" href="/css/site.css?v=${ASSET_V}">
<script src="/js/site.js?v=${ASSET_V}" defer></script>
</head>
<body class="${classes}">
<a class="skip" href="#main">Skip to content</a>
${bare ? '' : html`<header class="nav glass">
  <a class="brand" href="/">United <span>TFI</span></a>
  <button class="menu-toggle btn ghost" aria-expanded="false" aria-controls="site-nav" hidden>Menu</button>
  <nav id="site-nav" aria-label="Main">
    <a href="/" ${path === '/' ? raw('aria-current="page"') : ''}>Home</a>
    <a href="/clubs">Clubs</a>
    <a href="/fight">Fight Club</a>
    <a href="/#daily">Daily Battle</a>
    <a href="/adda/cinema-adda">Fan Adda</a>
    <a href="/guidelines">Guidelines</a>
    ${owner ? html`<a href="/mod" ${path === '/mod' ? raw('aria-current="page"') : ''}>Dashboard</a>` : ''}
    ${user
      ? html`<a class="nav-me" href="/profile" ${path.startsWith('/u/' + user.handle) ? raw('aria-current="page"') : ''}>${avatar({ displayName: user.display_name, favHero: user.fav_hero }, 'xs')}<span>@${user.handle}</span></a>`
      : html`<a href="/signin">Sign in</a><a class="nav-join" href="/signup">Join</a>`}
  </nav>
</header>`}
<main id="main" tabindex="-1">${body}</main>
${bare ? '' : html`<footer class="foot">
  <p class="foot-rule">${RULE}</p>
  <p>© ${new Date().getFullYear()} United TFI. Independent Telugu cinema fan project. <a href="/guidelines">Privacy, guidelines &amp; photo credits</a></p>
</footer>`}
</body>
</html>`;
}

function portrait(h, cls = '', lazy = false) {
  return html`<img class="${cls}${h.photo ? ' photo' : ''}" src="${h.photo || `/portraits/${h.slug}.svg?v=${ASSET_V}`}" alt="${h.name}" width="300" height="400" loading="${lazy ? 'lazy' : 'eager'}" decoding="async">`;
}

function shareBar(url) {
  return html`<div class="share" data-share-url="${url}">
    <button type="button" class="btn ghost" data-copy="${url}">Copy link</button>
    <span class="copy-msg" role="status"></span>
  </div>`;
}

export function room({ key, question, sides, label = 'Conversation' }) {
  const sideData = sides ? JSON.stringify(sides.map(s => ({ slug: s.slug, name: s.name }))) : '';
  return html`<section class="room" data-room="${key}" data-sides="${sideData}" aria-label="${label}">
  <ol class="feed" aria-live="polite" aria-relevant="additions"></ol>
  <div class="feed-state" role="status"><span class="spinner" aria-hidden="true"></span> Loading the conversation…</div>
  <form class="composer glass" novalidate>
    <p class="composer-q">${question}</p>
    <div class="replying" hidden>Replying to <b></b> <button type="button" class="link cancel-reply">Cancel</button></div>
    ${sides ? html`<fieldset class="corners"><legend>Pick your corner</legend>
      ${sides.map(s => html`<label class="corner-pick" style="${heroStyle(s)}"><input type="radio" name="side" value="${s.slug}" required> ${s.name}</label>`)}
    </fieldset>` : ''}
    <label class="sr" for="body-${key}">Your message</label>
    <textarea id="body-${key}" name="body" rows="3" maxlength="${LIMITS.bodyMax}" placeholder="English, Roman Telugu or తెలుగు — all welcome." required></textarea>
    <div class="composer-row">
      <span class="alias">Posting as <b data-alias>…</b> <button type="button" class="link" data-edit-alias>Change name</button></span>
      <span class="count" aria-live="off">0/${LIMITS.bodyMax}</span>
      <button class="btn" type="submit">Post</button>
    </div>
    <p class="form-msg" role="status"></p>
  </form>
</section>`;
}

/* ---------------- Home ---------------- */
export function home({ base, poll }) {
  const ticker = TICKER.map(t => html`<li class="${t.kind}">${t.kind === 'fan' ? html`<q>${t.text}</q>` : t.text}</li>`);
  const fanCredits = TICKER.filter(t => t.kind === 'fan');
  return html`
<section class="opening" aria-labelledby="title">
  <div class="opening-bg" aria-hidden="true"></div>
  <div class="opening-copy">
    <p class="kicker">Opening day · All shows housefull</p>
    <h1 id="title">United TFI</h1>
    <p class="subtitle">TFI Baagundali.</p>
  </div>
  <div class="stage" aria-label="Nine featured heroes">
    <ul class="ensemble">
      ${FEATURED.map((h, i) => html`<li style="--i:${i};--o:${i - 4};--a:${Math.abs(i - 4)};${heroStyle(h)}"><a href="#hero-${h.slug}" class="plate" aria-label="Jump to ${h.name}">${portrait(h)}</a></li>`)}
    </ul>
  </div>
  <div class="opening-actions">
    <a class="btn" href="#clubs">Skip to the clubs</a>
    <a class="btn ghost" href="/fight">Interval Fight Club</a>
  </div>
  <nav class="name-chips" aria-label="Jump to a hero">
    ${FEATURED.map(h => html`<a href="#hero-${h.slug}" style="${heroStyle(h)}">${h.name}</a>`)}
  </nav>
</section>

<section class="ticker" aria-label="Fan strip">
  <div class="ticker-track"><ul class="ticker-list">${ticker}</ul><ul class="ticker-list" aria-hidden="true">${ticker}</ul></div>
  <button type="button" class="ticker-toggle" aria-pressed="false">Pause</button>
</section>
<p class="ticker-credit">Lines in quotes are fan chants as reported by ${fanCredits.map((t, i) => html`${i ? ' and ' : ''}<a href="${t.url}" rel="noopener noreferrer" target="_blank">${t.credit}</a>`)}. Everything else is United TFI copy.</p>

<div class="reveals">
${FEATURED.map((h, i) => html`
<section class="reveal" id="hero-${h.slug}" style="${heroStyle(h)}" aria-labelledby="rv-${h.slug}">
  <div class="reveal-bg" aria-hidden="true"><span>${h.name}</span></div>
  <div class="reveal-inner">
    <a class="reveal-portrait" href="/club/${h.slug}" tabindex="-1" aria-hidden="true">${portrait(h, '', true)}</a>
    <div class="reveal-panel glass">
      <p class="kicker">${String(i + 1).padStart(2, '0')} / 09 · ${h.tag}</p>
      <h2 id="rv-${h.slug}">${h.name}</h2>
      <p class="reveal-film">${h.film}</p>
      <p class="reveal-q">${h.reveal}</p>
      <div class="actions">
        <a class="btn" href="/club/${h.slug}">Enter fan club</a>
        <a class="btn ghost" href="/fight?a=${h.slug}">Challenge a rival</a>
      </div>
    </div>
  </div>
</section>`)}
</div>

<section class="clubs section" id="clubs" aria-labelledby="clubs-h">
  <h2 id="clubs-h">Find your fan club</h2>
  <p class="lede">Nine clubhouses up front. ${DIRECTORY.length} more in the <a href="/clubs">full directory</a>.</p>
  <ul class="club-grid">
    ${FEATURED.map(h => html`<li style="${heroStyle(h)}"><a href="/club/${h.slug}" class="club-card">${portrait(h, 'thumb', true)}<span><b>${h.name}</b><small>${h.tag}</small></span></a></li>`)}
  </ul>
  <div class="actions center"><a class="btn ghost" href="/clubs">Search all clubs</a><a class="btn" href="/fight">Start an Interval Fight</a></div>
</section>

<section class="daily section" id="daily" aria-labelledby="daily-h">
  <div class="poster-card">
    <p class="kicker">Daily Battle · resets at midnight IST</p>
    <h2 id="daily-h">${poll.question}</h2>
    <form class="poll" data-poll="${poll.key}">
      ${poll.options.map((o, i) => html`<button type="button" class="poll-opt" data-choice="${i}" aria-pressed="false"><span class="poll-label">${o}</span><span class="poll-bar" aria-hidden="true"></span><span class="poll-count">–</span></button>`)}
      <p class="poll-msg" role="status">Tap to vote. You can change your pick until midnight.</p>
    </form>
  </div>
</section>

<section class="history section" id="history" aria-labelledby="hist-h">
  <h2 id="hist-h">When the timeline was the theatre</h2>
  <p class="lede">Documented moments from Telugu fandom on Twitter/X — and a new game inspired by each. The games are ours; the history is theirs.</p>
  <ol class="hist-list">
    ${HISTORY.map(e => html`<li class="hist glass-paper">
      <span class="hist-year">${e.year}</span>
      <h3>${e.title}</h3>
      <p>${e.account}</p>
      <p class="hist-src">Source: <a href="${e.url}" target="_blank" rel="noopener noreferrer">${e.source}</a></p>
      <p class="hist-game">${e.game}</p>
      <a class="btn" href="${fightPath(e.pair[0], e.pair[1], e.topic)}">${e.cta}</a>
    </li>`)}
  </ol>
</section>

<section class="adda-promo section" aria-labelledby="adda-h">
  <h2 id="adda-h">Fan Adda</h2>
  <div class="two">
    <a class="poster-card link-card" href="/adda/cinema-adda"><b>Cinema Adda</b><span>Spoiler-free. What did you watch, and would you send a friend?</span></a>
    <a class="poster-card link-card spoiler" href="/adda/spoiler-room"><b>Spoiler Room ⚠</b><span>Endings, twists, post-credit scenes. Enter at your own risk.</span></a>
  </div>
</section>`;
}

/* ---------------- Club ---------------- */
export function club({ hero, base }) {
  const url = `${base}/club/${hero.slug}`;
  return html`
<article class="club-page" style="${heroStyle(hero)}">
  <header class="club-head ${hero.featured ? '' : 'text-only'}">
    ${hero.featured ? html`<div class="club-portrait">${portrait(hero)}</div>` : ''}
    <div class="club-title glass">
      <p class="kicker">${hero.tag} · Fan Club</p>
      <h1>${hero.name} Fan Club</h1>
      <p class="club-q">${hero.question}</p>
      <div class="actions">
        <a class="btn" href="/fight?a=${hero.slug}">Challenge another club</a>
      </div>
      ${hero.photo ? photoCredit(hero) : ''}
      ${shareBar(url)}
    </div>
  </header>
  ${room({ key: `club:${hero.slug}`, question: hero.question, label: `${hero.name} Fan Club conversation` })}
</article>`;
}

function photoCredit(h) {
  const p = PHOTOS[h.slug];
  if (p.unlicensed) return html`<p class="photo-credit">${p.title}. ${p.note}.</p>`;
  if (p.source) return html`<p class="photo-credit">${p.title}. Film still via <a href="${p.source}" target="_blank" rel="noopener noreferrer">${p.publisher}</a>.</p>`;
  return html`<p class="photo-credit">Photo: <a href="${photoPageUrl(p.title)}" target="_blank" rel="noopener noreferrer">${p.author}</a>, ${p.license}, via Wikimedia Commons. Tinted for United TFI.</p>`;
}

/* ---------------- Directory ---------------- */
export function directory() {
  return html`
<section class="section dir">
  <h1>All fan clubs</h1>
  <p class="lede">Every club has its own room. Search by name, nickname or film.</p>
  <label class="search"><span class="sr">Search clubs</span><input type="search" id="club-search" placeholder="Search — try “Akhanda” or “Natural Star”" autocomplete="off"></label>
  <h2 class="dir-h">Featured</h2>
  <ul class="dir-list" data-filter>
    ${FEATURED.map(h => html`<li data-text="${`${h.name} ${h.tag} ${h.film}`.toLowerCase()}"><a href="/club/${h.slug}"><b>${h.name}</b> <span>${h.tag} · ${h.film}</span></a></li>`)}
  </ul>
  <h2 class="dir-h">More heroes</h2>
  <ul class="dir-list text-only" data-filter id="more-heroes">
    ${DIRECTORY.map(h => html`<li data-text="${`${h.name} ${h.tag} ${h.film}`.toLowerCase()}"><a href="/club/${h.slug}"><b>${h.name}</b> <span>${h.tag} · ${h.film}</span></a></li>`)}
  </ul>
  <p class="dir-empty" hidden role="status">No club matches that yet.</p>
</section>`;
}

/* ---------------- Fight picker ---------------- */
export function fightPicker({ a, b, topic }) {
  const opts = (sel) => HEROES.map(h => html`<option value="${h.slug}" ${h.slug === sel ? raw('selected') : ''}>${h.name}</option>`);
  return html`
<section class="section fight-pick">
  <p class="kicker">Two clubs. One topic. No popcorn breaks.</p>
  <h1>Interval Fight Club</h1>
  <p class="lede">${RULE}</p>
  <form class="pick-form poster-card" action="/fight/go" method="get">
    <div class="pick-row">
      <label>First corner<select name="a" required><option value="">Choose a hero</option>${opts(a)}</select></label>
      <span class="vs" aria-hidden="true">vs</span>
      <label>Second corner<select name="b" required><option value="">Choose a hero</option>${opts(b)}</select></label>
    </div>
    <fieldset class="topics"><legend>Pick the debate</legend>
      ${TOPICS.map((t, i) => html`<label class="topic-opt"><input type="radio" name="topic" value="${t.slug}" ${(topic ? t.slug === topic : i === 0) ? raw('checked') : ''}><b>${t.tag}</b><span>${t.question}</span></label>`)}
    </fieldset>
    <p class="form-msg" role="status"></p>
    <button class="btn big" type="submit">Enter the arena</button>
  </form>
</section>`;
}

/* ---------------- Fight room ---------------- */
export function fightRoom({ a, b, topic, base }) {
  const url = base + fightPath(a.slug, b.slug, topic.slug);
  return html`
<article class="fight-page">
  <header class="arena">
    <a class="corner left" href="/club/${a.slug}" style="${heroStyle(a)}">${a.featured ? portrait(a) : ''}<span><small>Corner</small>${a.name}<em>Back to club →</em></span></a>
    <div class="arena-mid glass">
      <p class="kicker">Interval Fight Club · ${topic.tag}</p>
      <h1><span>${a.name}</span> <i>vs</i> <span>${b.name}</span></h1>
      <p class="rule">${RULE}</p>
    </div>
    <a class="corner right" href="/club/${b.slug}" style="${heroStyle(b)}">${b.featured ? portrait(b) : ''}<span><small>Corner</small>${b.name}<em>Back to club →</em></span></a>
  </header>
  <nav class="topic-tabs" aria-label="Other debates for this pair">
    ${TOPICS.map(t => html`<a href="${fightPath(a.slug, b.slug, t.slug)}" ${t.slug === topic.slug ? raw('aria-current="page"') : ''}>${t.tag}</a>`)}
  </nav>
  ${shareBar(url)}
  <p class="prompt-hint">Argue scenes, performances, music, theatre memories. Not people.</p>
  ${room({ key: `fight:${[a.slug, b.slug].sort().join('~')}:${topic.slug}`, question: topic.question, sides: [a, b], label: `${a.name} vs ${b.name} ${topic.tag}` })}
</article>`;
}

/* ---------------- Adda ---------------- */
export function adda({ r, base }) {
  return html`
<article class="adda-page ${r.spoilers ? 'spoilers' : ''}">
  <header class="section adda-head">
    <p class="kicker">Fan Adda</p>
    <h1>${r.name}${r.spoilers ? ' ⚠' : ''}</h1>
    ${r.spoilers ? html`<p class="spoiler-warn"><b>Spoilers ahead.</b> Endings and twists are discussed openly here. <a href="/adda/cinema-adda">Take me to the spoiler-free room</a>.</p>` : html`<p class="lede">No endings, no twists. Spoilers go to the <a href="/adda/spoiler-room">Spoiler Room</a>.</p>`}
    <nav class="topic-tabs">${ADDA_ROOMS.map(x => html`<a href="/adda/${x.slug}" ${x.slug === r.slug ? raw('aria-current="page"') : ''}>${x.name}</a>`)}</nav>
    ${shareBar(`${base}/adda/${r.slug}`)}
  </header>
  ${room({ key: `adda:${r.slug}`, question: r.question, label: r.name })}
</article>`;
}

/* ---------------- Guidelines & privacy ---------------- */
export function guidelines() {
  return html`
<article class="section prose">
  <h1>Community guidelines &amp; privacy</h1>
  <p class="big-rule">${RULE}</p>
  <h2>The rules</h2>
  <ul>
    <li>Argue about scenes, performances, music, box office and theatre memories. Never attack a fan, an actor’s family, a caste, a region or a religion.</li>
    <li>No slurs, threats, doxxing or sharing anyone’s personal details.</li>
    <li>Spoilers go to the <a href="/adda/spoiler-room">Spoiler Room</a> only.</li>
    <li>Don’t impersonate actors, crew or other fans. Don’t post fake “leaks” or fake tweets.</li>
    <li>Any language is welcome: English, Roman Telugu, తెలుగు.</li>
  </ul>
  <h2>What we store</h2>
  <ul>
    <li><b>A fan identity cookie.</b> The first time you set an alias, post, vote or report, your browser gets a random session cookie (<code>utfi_sid</code>). It is HttpOnly, SameSite=Lax and Secure on the live site. We store only a one-way hash of it — no name, email, phone or password.</li>
    <li><b>Your fan alias</b> (randomly assigned, changeable), your messages, which corner you backed, your daily-poll vote and any reports you file, each with a timestamp.</li>
    <li>We use your IP address for rate limits and guest counts. Shared servers store keyed hashes, not raw IP addresses. Online counts cover five minutes. Expired entries are cleared during later traffic.</li>
    <li>Fonts are loaded from Google Fonts, which receives your IP address when the page loads.</li>
  </ul>
  <h2>Who can see the rooms?</h2>
  <p>Anyone with the link can read the rooms and post, as a guest or with a free fan account. Posts show your fan alias or display name, never your email. The site asks search engines not to list it.</p>
  <h2>Deleting and ownership</h2>
  <p>You can delete any message you posted from the same browser. Deletion hides the message body from the room immediately. The database retains the original row and a deletion timestamp. If you clear your cookies or switch browsers you get a new identity, and you can no longer delete earlier posts from the old one — ask a moderator via the report button if you need one removed.</p>
  <h2 id="image-credits">Image credits</h2>
  <p>Wikimedia Commons photographs are credited below. Images marked as supplied by the site owner are not ours; rights belong to their owners, and we’ll remove any on request. Images are cropped and tinted to each club's palette. Where no photo is present, the portrait is an original United TFI engraving.</p>
  <ul class="credits">${HEROES.filter(h => h.photo).map(h => PHOTOS[h.slug].unlicensed ? html`<li>${h.name}: ${PHOTOS[h.slug].title}. ${PHOTOS[h.slug].note}.</li>` : PHOTOS[h.slug].source ? html`<li>${PHOTOS[h.slug].title}. Film still via <a href="${PHOTOS[h.slug].source}">${PHOTOS[h.slug].publisher}</a>.</li>` : html`<li>${h.name}: <a href="${photoPageUrl(PHOTOS[h.slug].title)}" target="_blank" rel="noopener noreferrer">${PHOTOS[h.slug].title}</a> — ${PHOTOS[h.slug].author}, ${PHOTOS[h.slug].license}</li>`)}
    ${Object.entries(JOIN_PHOTOS).map(([slug, p]) => p.unlicensed ? html`<li>${HERO_BY_SLUG.get(slug).name} (sign-in screen): ${p.title}. ${p.note}.</li>` : html`<li>${HERO_BY_SLUG.get(slug).name} (sign-in screen): <a href="${photoPageUrl(p.title)}" target="_blank" rel="noopener noreferrer">${p.title}</a> — ${p.author}, ${p.license}</li>`)}</ul>
  <h2>Reporting</h2>
  <p>Every message has a Report button. Reports go to a private moderator queue; moderators can hide a message or dismiss the report. Reports are anonymous to other fans.</p>
</article>`;
}

export function modPage({ owner = false } = {}) {
  return html`
<section class="section mod" ${owner ? raw('data-owner') : ''}>
  <h1>Owner dashboard</h1>
  <form class="mod-login poster-card" ${owner ? raw('hidden') : ''}><label>Moderator token <input type="password" name="token" autocomplete="off" required></label><button type="button" class="btn ghost" data-show-token aria-pressed="false">Show token</button><button class="btn" type="submit">Open dashboard</button></form>
  <div class="mod-stats" hidden>
    <p class="stats-updated" role="status"></p>
    <div class="stat-grid" data-tiles></div>
    <div class="stat-panels">
      <div class="poster-card"><h2>Sign-ups, last 14 days</h2><div class="bars" data-bars></div></div>
      <div class="poster-card"><h2>Busiest rooms, last 24 h</h2><ol class="stat-list" data-rooms></ol></div>
      <div class="poster-card"><h2>Newest accounts</h2><ol class="stat-list" data-recent></ol></div>
    </div>
  </div>
  <h2 class="mod-queue-h" hidden>Report queue</h2>
  <p class="form-msg" role="status"></p>
  <ol class="mod-list"></ol>
</section>`;
}

export function notFound() {
  return html`<section class="section prose"><h1>Reel missing.</h1><p>That page didn’t make the final cut. <a href="/">Back to the opening</a> or <a href="/clubs">find a club</a>.</p></section>`;
}

/* ================= Accounts ================= */
/** The six heroes on the sign-in / sign-up screen, in display order. */
export const JOIN_HEROES = ['prabhas', 'mahesh-babu', 'pawan-kalyan', 'jr-ntr', 'allu-arjun', 'ram-charan'].map(s => HERO_BY_SLUG.get(s));

const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => [...w][0] || '').join('').toUpperCase() || '?';
export function avatar(u, size = '') {
  const h = u.favHero && HERO_BY_SLUG.get(u.favHero);
  return html`<span class="avatar ${size}" style="${h ? heroStyle(h) : ''}" aria-hidden="true">${initials(u.displayName)}</span>`;
}

const GOOGLE_ICON = raw('<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>');
const X_ICON = raw('<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M18.9 1.2h3.7l-8 9.2L24 22.8h-7.4l-5.8-7.6-6.6 7.6H.5L9 13 0 1.2h7.6l5.2 6.9 6.1-6.9zm-1.3 19.4h2L6.5 3.3H4.3l13.3 17.3z"/></svg>');

const AUTH_ERRORS = {
  expired: 'That sign-in took too long or was opened in another tab. Please try again.',
  cancelled: 'Sign-in was cancelled.',
  provider: 'We couldn’t reach the sign-in provider. Please try again.',
  'google-off': 'Google sign-in isn’t set up on this site yet. Use email for now.',
  'x-off': 'X sign-in isn’t set up on this site yet. Use email for now.',
  'google-taken': 'That Google account is already linked to a different fan account.',
  'x-taken': 'That X account is already linked to a different fan account.',
  'email-exists': 'An account already uses that email. Sign in with your password, then connect it in Settings.',
  'slow-down': 'Too many attempts. Wait a few minutes and try again.',
};

/* ---------------- Sign in / sign up (full screen) ---------------- */
export function authPage({ mode, error, next }) {
  const up = mode === 'signup';
  const q = next ? `?next=${encodeURIComponent(next)}` : '';
  const show = (m) => (m === mode ? '' : raw('hidden'));
  const dis = (m) => (m === mode ? '' : raw('disabled'));
  return html`
<div class="auth-screen" data-mode="${mode}" data-next="${next}">
  <section class="auth-stage" aria-labelledby="auth-stage-h">
    <div class="stage-top">
      <a class="brand" href="/">United <span>TFI</span></a>
      <p class="stage-show">FDFS · 6 heroes · Housefull</p>
    </div>
    <div class="marquee" aria-hidden="true">
      <span class="marquee-kicker">Now showing</span>
      <span class="marquee-name" data-marquee>${JOIN_HEROES[0].name}</span>
    </div>
    <div class="screen" data-screen>
      <div class="screen-beam" aria-hidden="true"></div>
      ${JOIN_HEROES.map((h, i) => html`
      <figure class="slide ${i === 0 ? 'is-on' : ''}" data-slide="${h.slug}" style="${heroStyle(h)}">
        <img src="/portraits/join/${h.slug}.webp?v=${ASSET_V}" alt="${h.name}" width="600" height="800" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async">
        <figcaption><small>${h.tag}</small><b>${h.name}</b><em>${h.film}</em></figcaption>
      </figure>`)}
      <div class="ticket" data-ticket aria-hidden="true">
        <span class="ticket-admit">Admit one</span>
        <b data-ticket-name>—</b>
        <span data-ticket-seat>Row F · Seat 07 · FDFS</span>
      </div>
    </div>
    <h1 id="auth-stage-h" class="pick-prompt">Every fan has a hero. <em>Pick yours from the reel.</em></h1>
    <fieldset class="filmstrip">
      <legend class="sr">Your favourite hero (optional)</legend>
      ${JOIN_HEROES.map((h, i) => html`
      <label class="frame" style="${heroStyle(h)}" data-seat="${String(i * 3 + 4).padStart(2, '0')}">
        <input class="sr" type="radio" name="favHero" value="${h.slug}" form="auth-form">
        <img src="/portraits/join/${h.slug}.webp?v=${ASSET_V}" alt="" width="600" height="800" loading="lazy" decoding="async">
        <span>${h.name}</span>
      </label>`)}
    </fieldset>
    <p class="auth-stage-rule">${RULE} <a href="/guidelines#image-credits">Photo credits</a></p>
  </section>

  <section class="auth-panel" aria-label="${up ? 'Create your account' : 'Sign in'}">
    <a class="auth-back" href="/">← Back to United TFI</a>
    <div class="auth-card">
      <nav class="auth-tabs" aria-label="Sign in or sign up">
        <a href="/signin${q}" data-mode-link="signin" ${up ? '' : raw('aria-current="page"')}>Sign in</a>
        <a href="/signup${q}" data-mode-link="signup" ${up ? raw('aria-current="page"') : ''}>Sign up</a>
      </nav>
      <h2 data-for="signup" ${show('signup')}>Get your seat in the theatre.</h2>
      <h2 data-for="signin" ${show('signin')}>Welcome back to the adda.</h2>
      <p class="auth-sub" data-for="signup" ${show('signup')}>One account keeps your name, posts and votes on every device.</p>
      <p class="auth-sub" data-for="signin" ${show('signin')}>Your clubs, fights and Daily Battle picks are right where you left them.</p>
      ${AUTH_ERRORS[error] ? html`<p class="auth-alert" role="alert">${AUTH_ERRORS[error]}</p>` : ''}

      <div class="auth-social">
        <a class="social-btn google" href="/auth/google${q}">${GOOGLE_ICON}<span>Continue with Google</span></a>
        <a class="social-btn x" href="/auth/x${q}">${X_ICON}<span>Continue with X (Twitter)</span></a>
      </div>
      <p class="auth-or"><span>or use your email</span></p>

      <form id="auth-form" class="auth-form" novalidate>
        <div class="field-row" data-for="signup" ${show('signup')}>
          <label class="field">Display name
            <input type="text" name="displayName" autocomplete="nickname" maxlength="${LIMITS.aliasMax}" placeholder="Balcony Seat Bhargav" required ${dis('signup')}>
          </label>
          <label class="field">Handle
            <span class="at-input"><span aria-hidden="true">@</span><input type="text" name="handle" autocomplete="username" maxlength="${ACCOUNT_LIMITS.handleMax}" pattern="[a-z0-9_]+" placeholder="fdfs_fan" spellcheck="false" autocapitalize="none" required ${dis('signup')}></span>
          </label>
        </div>
        <label class="field" data-for="signup" ${show('signup')}>Email
          <input type="email" name="email" autocomplete="email" placeholder="you@example.com" required ${dis('signup')}>
        </label>
        <label class="field" data-for="signin" ${show('signin')}>Email or handle
          <input type="text" name="login" autocomplete="username" placeholder="you@example.com or @handle" spellcheck="false" autocapitalize="none" required ${dis('signin')}>
        </label>
        <label class="field">Password
          <span class="pw-input">
            <input type="password" name="password" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="${ACCOUNT_LIMITS.passwordMin}" required>
            <button type="button" class="pw-toggle" aria-pressed="false">Show</button>
          </span>
          <small class="hint" data-for="signup" ${show('signup')}>At least ${ACCOUNT_LIMITS.passwordMin} characters.</small>
        </label>
        <p class="auth-pick" data-for="signup" ${show('signup')}>Your hero: <b data-picked>not picked yet</b> <span>· pick a frame from the film reel</span></p>
        <p class="form-msg" role="status"></p>
        <button class="btn big auth-submit" type="submit"><span data-for="signup" ${show('signup')}>Create my account</span><span data-for="signin" ${show('signin')}>Sign in</span></button>
      </form>

      <p class="auth-switch" data-for="signup" ${show('signup')}>Already a member? <a href="/signin${q}" data-mode-link="signin">Sign in</a></p>
      <p class="auth-switch" data-for="signin" ${show('signin')}>New to United TFI? <a href="/signup${q}" data-mode-link="signup">Create an account</a></p>
      <p class="auth-fine">By continuing you agree to the <a href="/guidelines">community guidelines &amp; privacy notes</a>. You can still browse and post as a guest.</p>
    </div>
  </section>
</div>`;
}

/* ---------------- Profile ---------------- */
const fmtDate = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });
const fmtMonth = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
function roomInfo(key) {
  const r = parseRoom(key);
  if (!r) return { label: 'A room', href: '/' };
  if (r.kind === 'club') return { label: `${r.hero.name} Fan Club`, href: `/club/${r.hero.slug}` };
  if (r.kind === 'fight') {
    const [a, b] = r.sides.map(s => HERO_BY_SLUG.get(s));
    return { label: `${a.name} vs ${b.name} · ${r.topic.tag}`, href: fightPath(a.slug, b.slug, r.topic.slug) };
  }
  return { label: r.adda.name, href: `/adda/${r.adda.slug}` };
}

export function profile({ user: u, stats, clubs, recent, own }) {
  const fav = u.favHero && HERO_BY_SLUG.get(u.favHero);
  const showPosts = own || u.prefs.showActivity;
  return html`
<article class="profile-page" style="${fav ? heroStyle(fav) : ''}">
  <header class="profile-banner">
    <div class="profile-banner-bg" aria-hidden="true"><span>${fav ? fav.name : 'United TFI'}</span></div>
    ${fav?.photo ? html`<div class="profile-poster" aria-hidden="true">${portrait(fav)}</div>` : ''}
    <div class="profile-id">
      ${avatar(u, 'xl')}
      <div class="profile-names">
        <p class="kicker">${fav ? `${fav.tag} fan` : 'TFI fan'} · Joined ${fmtMonth.format(u.createdAt)}</p>
        <h1>${u.displayName}</h1>
        <p class="profile-handle">@${u.handle}</p>
      </div>
    </div>
  </header>

  <div class="profile-body">
    <section class="profile-about poster-card" aria-label="About">
      ${u.bio ? html`<p class="profile-bio">${u.bio}</p>` : own ? html`<p class="profile-bio empty">No bio yet. Tell the adda which first-day-first-show you’ll never forget.</p>` : ''}
      <ul class="profile-facts">
        ${fav ? html`<li><span>Favourite hero</span><a class="hero-chip" href="/club/${fav.slug}" style="${heroStyle(fav)}">${fav.name}</a></li>` : ''}
        ${u.location ? html`<li><span>From</span><b>${u.location}</b></li>` : ''}
        <li><span>Member since</span><b>${fmtDate.format(u.createdAt)}</b></li>
        ${typeof u.x === 'string' ? html`<li><span>On X</span><a href="https://x.com/${u.x}" target="_blank" rel="noopener noreferrer">@${u.x}</a></li>` : ''}
      </ul>
      ${own ? html`<div class="actions"><a class="btn" href="/settings">Edit profile</a><a class="btn ghost" href="/settings#preferences">Settings</a></div>` : ''}
    </section>

    <ul class="profile-stats" aria-label="Activity">
      <li><b>${stats.posts}</b><span>Posts</span></li>
      <li><b>${stats.replies}</b><span>Replies</span></li>
      <li><b>${stats.fights}</b><span>Fights joined</span></li>
      <li><b>${stats.votes}</b><span>Daily votes</span></li>
    </ul>

    <div class="profile-cols">
      <section class="profile-activity" aria-labelledby="act-h">
        <h2 id="act-h">Recent posts</h2>
        ${!showPosts ? html`<p class="lede">${u.displayName} keeps their activity private.</p>`
          : recent.length ? html`<ol class="profile-feed">${recent.map(m => { const r = roomInfo(m.room); return html`<li>
              <p class="meta"><a href="${r.href}">${r.label}</a> · <time datetime="${new Date(m.created_at).toISOString()}">${fmtDate.format(m.created_at)}</time>${m.parent_id ? ' · reply' : ''}${m.side ? html` · <span class="badge" style="${heroStyle(HERO_BY_SLUG.get(m.side))}">Backing ${HERO_BY_SLUG.get(m.side).name}</span>` : ''}</p>
              <p class="body">${m.body}</p></li>`; })}</ol>`
          : html`<div class="profile-empty poster-card"><p>No posts yet. The interval is the perfect time to start.</p><div class="actions"><a class="btn" href="/fight">Start an Interval Fight</a><a class="btn ghost" href="/clubs">Find a club</a></div></div>`}
        ${own && !u.prefs.showActivity ? html`<p class="hint">Only you can see this list. <a href="/settings#preferences">Change</a></p>` : ''}
      </section>
      <aside class="profile-side" aria-labelledby="clubs-h">
        <h2 id="clubs-h">Clubs</h2>
        ${showPosts && clubs.length ? html`<ul class="club-chips">${clubs.map(c => { const h = HERO_BY_SLUG.get(c.slug); return h ? html`<li><a class="hero-chip" href="/club/${h.slug}" style="${heroStyle(h)}">${h.name} <small>${c.n}</small></a></li>` : ''; })}</ul>`
          : html`<p class="hint">No club posts yet.</p>`}
      </aside>
    </div>
  </div>
</article>`;
}

/* ---------------- Settings ---------------- */
const SETTINGS_FLASH = {
  ...AUTH_ERRORS,
  expired: 'That connection took too long. Please try again.',
};
export function settings({ user: u, providers, flash }) {
  const toggle = (name, label, hint, on) => html`<label class="switch"><input type="checkbox" name="${name}" ${on ? raw('checked') : ''}><span class="switch-ui" aria-hidden="true"></span><span><b>${label}</b><small>${hint}</small></span></label>`;
  const conn = (key, name, icon, linked, detail) => html`<li class="conn">
    <span class="conn-icon ${key}">${icon}</span>
    <span class="conn-text"><b>${name}</b><small>${linked ? `Connected${detail ? ` as ${detail}` : ''}` : providers[key] ? 'Not connected' : 'Not set up on this site yet'}</small></span>
    ${linked ? html`<button type="button" class="btn ghost" data-disconnect="${key}">Disconnect</button>`
      : providers[key] ? html`<a class="btn" href="/auth/${key}?link=1">Connect</a>` : html`<span class="btn ghost" aria-disabled="true">Unavailable</span>`}
  </li>`;
  return html`
<section class="settings-page section">
  <header class="settings-head">
    ${avatar(u, 'lg')}
    <div><p class="kicker">Account settings</p><h1>${u.displayName}</h1><p class="profile-handle"><a href="/u/${u.handle}">@${u.handle}</a> · <a href="/u/${u.handle}">View profile</a></p></div>
  </header>
  ${flash.welcome ? html`<p class="flash" role="status"><b>Welcome to United TFI!</b> Check your handle and pick your favourite hero below.</p>` : ''}
  ${flash.connected === 'google' || flash.connected === 'x' ? html`<p class="flash" role="status">${flash.connected === 'google' ? 'Google' : 'X'} is now connected to your account.</p>` : ''}
  ${SETTINGS_FLASH[flash.error] ? html`<p class="flash err" role="alert">${SETTINGS_FLASH[flash.error]}</p>` : ''}

  <div class="settings-grid">
    <nav class="settings-nav" aria-label="Settings sections">
      <a href="#profile">Profile</a><a href="#account">Email &amp; password</a><a href="#connections">Connected accounts</a><a href="#preferences">Preferences</a><a href="#sessions">Sign out</a><a href="#danger" class="danger">Delete account</a>
    </nav>
    <div class="settings-sections">
      <form class="poster-card settings-card" id="profile" data-settings="profile" novalidate>
        <h2>Profile</h2>
        <p class="hint">This is what other fans see on your profile and next to your posts.</p>
        <div class="field-row">
          <label class="field">Display name<input type="text" name="displayName" value="${u.displayName}" maxlength="${LIMITS.aliasMax}" required></label>
          <label class="field">Handle<span class="at-input"><span aria-hidden="true">@</span><input type="text" name="handle" value="${u.handle}" maxlength="${ACCOUNT_LIMITS.handleMax}" spellcheck="false" autocapitalize="none" required></span></label>
        </div>
        <label class="field">Bio<textarea name="bio" rows="3" maxlength="${ACCOUNT_LIMITS.bioMax}" placeholder="Pushpa FDFS at Sudarshan 35mm. Still recovering.">${u.bio}</textarea><small class="hint"><span data-count>${[...u.bio].length}</span>/${ACCOUNT_LIMITS.bioMax}</small></label>
        <div class="field-row">
          <label class="field">Location<input type="text" name="location" value="${u.location}" maxlength="${ACCOUNT_LIMITS.locationMax}" placeholder="Hyderabad"></label>
          <label class="field">Favourite hero<select name="favHero"><option value="">No favourite yet</option>${HEROES.map(h => html`<option value="${h.slug}" ${h.slug === u.favHero ? raw('selected') : ''}>${h.name}</option>`)}</select></label>
        </div>
        <p class="form-msg" role="status"></p>
        <button class="btn" type="submit">Save profile</button>
      </form>

      <div class="poster-card settings-card" id="account">
        <h2>Email &amp; password</h2>
        <form data-settings="email" novalidate>
          <label class="field">Email<input type="email" name="email" value="${u.email || ''}" autocomplete="email" placeholder="you@example.com" required></label>
          ${u.hasPassword ? html`<label class="field">Current password<input type="password" name="password" autocomplete="current-password" required></label>` : html`<p class="hint">For your safety, changing your email works within 10 minutes of signing in with Google or X.</p>`}
          <p class="form-msg" role="status"></p>
          <button class="btn ghost" type="submit">Update email</button>
        </form>
        <hr>
        <form data-settings="password" novalidate>
          <h3>${u.hasPassword ? 'Change password' : 'Set a password'}</h3>
          ${u.hasPassword ? html`<label class="field">Current password<input type="password" name="current" autocomplete="current-password" required></label>` : html`<p class="hint">You signed up with Google or X. Add a password to also sign in with your email (within 10 minutes of signing in).</p>`}
          <div class="field-row">
            <label class="field">New password<input type="password" name="next" autocomplete="new-password" minlength="${ACCOUNT_LIMITS.passwordMin}" required></label>
            <label class="field">Confirm new password<input type="password" name="confirm" autocomplete="new-password" minlength="${ACCOUNT_LIMITS.passwordMin}" required></label>
          </div>
          <p class="form-msg" role="status"></p>
          <button class="btn ghost" type="submit">${u.hasPassword ? 'Change password' : 'Set password'}</button>
        </form>
      </div>

      <div class="poster-card settings-card" id="connections">
        <h2>Connected accounts</h2>
        <p class="hint">Use these to sign in with one tap. We never post anything for you.</p>
        <ul class="conn-list">
          ${conn('google', 'Google', GOOGLE_ICON, u.google, '')}
          ${conn('x', 'X (Twitter)', X_ICON, !!u.x, typeof u.x === 'string' ? `@${u.x}` : '')}
        </ul>
        <p class="form-msg" role="status" data-conn-msg></p>
      </div>

      <form class="poster-card settings-card" id="preferences" data-settings="preferences">
        <h2>Preferences</h2>
        <div class="switches">
          ${toggle('showActivity', 'Show my recent posts on my profile', 'Turn off to keep your post list private. Posts in rooms stay visible.', u.prefs.showActivity)}
          ${toggle('blurSpoilers', 'Blur messages in the Spoiler Room', 'Tap a blurred message to read it.', u.prefs.blurSpoilers)}
          ${toggle('reduceMotion', 'Reduce motion', 'Turns off the 3D scroll, tilts and the moving ticker.', u.prefs.reduceMotion)}
        </div>
        <p class="form-msg" role="status"></p>
      </form>

      <div class="poster-card settings-card" id="sessions">
        <h2>Sign out</h2>
        <div class="actions">
          <button type="button" class="btn" data-signout>Sign out</button>
          <button type="button" class="btn ghost" data-signout-others>Sign out of other devices</button>
        </div>
        <p class="form-msg" role="status"></p>
      </div>

      <form class="poster-card settings-card danger" id="danger" data-settings="delete" novalidate>
        <h2>Delete account</h2>
        <p>This removes your account, handle, email and sign-in connections. It can’t be undone.</p>
        <label class="check"><input type="checkbox" name="removePosts"> Also delete all my posts from the rooms</label>
        <label class="field">Type <b>@${u.handle}</b> to confirm<input type="text" name="confirm" autocomplete="off" spellcheck="false" autocapitalize="none" required></label>
        ${u.hasPassword ? html`<label class="field">Your password<input type="password" name="password" autocomplete="current-password" required></label>` : html`<p class="hint">For your safety, deleting works within 10 minutes of signing in with Google or X.</p>`}
        <p class="form-msg" role="status"></p>
        <button class="btn danger-btn" type="submit">Delete my account</button>
      </form>
    </div>
  </div>
</section>`;
}
