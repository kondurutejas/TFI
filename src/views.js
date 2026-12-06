import { html, raw } from './html.js';
import { DIRECTORY, HEROES, HERO_BY_SLUG, TOPICS, ADDA_ROOMS, TICKER, HISTORY, LIMITS, PHOTOS, photoPageUrl } from './data/heroes.js';
const FEATURED = HEROES.filter(h => h.featured);
import { fightPath } from './rooms.js';

export const ASSET_V = '7';
const RULE = 'Challenge the take. Respect the fan.';
const heroStyle = (h) => h.palette ? `--hero:${h.palette.base};--hero-deep:${h.palette.deep};--hero-light:${h.palette.light}` : '';

export function layout({ title, description, path, base, image, body, bodyClass = '' }) {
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
<body class="${bodyClass}">
<a class="skip" href="#main">Skip to content</a>
<header class="nav glass">
  <a class="brand" href="/">United <span>TFI</span></a>
  <button class="menu-toggle btn ghost" aria-expanded="false" aria-controls="site-nav" hidden>Menu</button>
  <nav id="site-nav" aria-label="Main">
    <a href="/clubs">Clubs</a>
    <a href="/fight">Fight Club</a>
    <a href="/#daily">Daily Battle</a>
    <a href="/adda/cinema-adda">Fan Adda</a>
    <a href="/guidelines">Guidelines</a>
  </nav>
</header>
<main id="main" tabindex="-1">${body}</main>
<footer class="foot">
  <p class="foot-rule">${RULE}</p>
  <p>© ${new Date().getFullYear()} United TFI. Independent Telugu cinema fan project. <a href="/guidelines">Privacy, guidelines &amp; photo credits</a></p>
</footer>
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
    <li>Your IP address is used briefly in memory for rate limiting and is not written to the database.</li>
    <li>Fonts are loaded from Google Fonts, which receives your IP address when the page loads.</li>
  </ul>
  <h2>Who can see the rooms?</h2>
  <p>Only the signed-in owner can open these rooms. Cloudflare Access verifies sign-in through the configured identity provider. The app checks the signed account ID before serving pages, photos or conversations. Browser fan aliases still identify posts and votes.</p>
  <h2>Deleting and ownership</h2>
  <p>You can delete any message you posted from the same browser. Deletion hides the message body from the room immediately. The database retains the original row and a deletion timestamp. If you clear your cookies or switch browsers you get a new identity, and you can no longer delete earlier posts from the old one — ask a moderator via the report button if you need one removed.</p>
  <h2>Image credits</h2>
  <p>Film stills and Wikimedia Commons photographs are credited below. Images are cropped and tinted to each club's palette. Where no photo is present, the portrait is an original United TFI engraving.</p>
  <ul class="credits">${HEROES.filter(h => h.photo).map(h => PHOTOS[h.slug].source ? html`<li>${PHOTOS[h.slug].title}. Film still via <a href="${PHOTOS[h.slug].source}">${PHOTOS[h.slug].publisher}</a>.</li>` : html`<li>${h.name}: <a href="${photoPageUrl(PHOTOS[h.slug].title)}" target="_blank" rel="noopener noreferrer">${PHOTOS[h.slug].title}</a> — ${PHOTOS[h.slug].author}, ${PHOTOS[h.slug].license}</li>`)}</ul>
  <h2>Reporting</h2>
  <p>Every message has a Report button. Reports go to a private moderator queue; moderators can hide a message or dismiss the report. Reports are anonymous to other fans.</p>
</article>`;
}

export function modPage() {
  return html`
<section class="section mod">
  <h1>Moderator queue</h1>
  <form class="mod-login poster-card"><label>Moderator token <input type="password" name="token" autocomplete="off" required></label><button type="button" class="btn ghost" data-show-token aria-pressed="false">Show token</button><button class="btn" type="submit">Open queue</button></form>
  <p class="form-msg" role="status"></p>
  <ol class="mod-list"></ol>
</section>`;
}

export function notFound() {
  return html`<section class="section prose"><h1>Reel missing.</h1><p>That page didn’t make the final cut. <a href="/">Back to the opening</a> or <a href="/clubs">find a club</a>.</p></section>`;
}
