// United TFI client: 3D scroll, ticker, rooms (chat), daily poll, directory search, moderation.
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const motionMQ = matchMedia('(prefers-reduced-motion: reduce)');
  // the account "Reduce motion" preference adds body.calm; treat it like the OS setting
  const reduceMQ = { get matches() { return motionMQ.matches || !!document.body?.classList.contains('calm'); }, addEventListener: (...a) => motionMQ.addEventListener(...a) };
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
    return n;
  };

  async function api(path, opts = {}) {
    const init = { credentials: 'same-origin', signal: AbortSignal.timeout(15000), headers: { 'X-UTFI': '1' }, ...opts };
    if (opts.json !== undefined) { init.method = init.method || 'POST'; init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.json); }
    if (opts.token) init.headers.Authorization = `Bearer ${opts.token}`;
    let res;
    try { res = await fetch(path, init); } catch { throw Object.assign(new Error('Network trouble. Check your connection and retry.'), { status: 0 }); }
    if (res.ok && !res.headers.get('content-type')?.includes('application/json')) {
      throw new Error('The server did not confirm the request. Check your sign-in and retry.');
    }
    let data;
    try { data = await res.json(); }
    catch {
      if (res.ok) throw new Error('The response was incomplete. Please retry.');
      data = {};
    }
    if (!res.ok) throw Object.assign(new Error(data.error || ({ 401: 'Sign in again, then retry.', 429: 'Please try again shortly.', 503: 'Please try again shortly.' }[res.status]) || `Request failed (${res.status}).`), { status: res.status, data });
    return data;
  }

  /* ================= 3D scroll choreography ================= */
  function initScroll() {
    const opening = $('.opening'), ensemble = $('.ensemble'), reveals = $$('.reveal');
    if (!opening && !reveals.length) return;
    const visible = new Set();
    const io = new IntersectionObserver((es) => es.forEach(e => e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)), { rootMargin: '20% 0px' });
    reveals.forEach(r => io.observe(r));
    let ticking = false;
    function frame() {
      ticking = false;
      if (reduceMQ.matches) return;
      const vh = innerHeight;
      if (opening) {
        const r = opening.getBoundingClientRect();
        opening.style.setProperty('--s', clamp(-r.top / (r.height * 0.75)).toFixed(3));
      }
      for (const sec of visible) {
        const r = sec.getBoundingClientRect();
        const p = clamp((vh - r.top) / (vh + r.height));
        const e = easeOut(clamp((vh - r.top) / (vh * 0.8)));
        const t = easeOut(clamp((vh - r.top - vh * 0.22) / (vh * 0.55)));
        const x = clamp(-r.top / (r.height * 0.9));
        sec.style.setProperty('--p', p.toFixed(3));
        sec.style.setProperty('--e', e.toFixed(3));
        sec.style.setProperty('--t', t.toFixed(3));
        sec.style.setProperty('--x', x.toFixed(3));
      }
    }
    const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
    addEventListener('scroll', req, { passive: true });
    addEventListener('resize', req);
    reduceMQ.addEventListener?.('change', () => {
      if (reduceMQ.matches) [opening, ...reveals].forEach(n => n && ['--s', '--p', '--e', '--t', '--x'].forEach(v => n.style.removeProperty(v)));
      req();
    });
    // reveal sections start "unrevealed" only when we can animate them
    if (!reduceMQ.matches) reveals.forEach(s => { const r = s.getBoundingClientRect(); if (r.top > innerHeight) { s.style.setProperty('--e', 0); s.style.setProperty('--t', 0); } });
    frame();
    // gentle pointer tilt on the ensemble poster
    if (ensemble && opening && matchMedia('(pointer: fine)').matches) {
      opening.addEventListener('pointermove', (ev) => {
        if (reduceMQ.matches) return;
        const r = opening.getBoundingClientRect();
        ensemble.style.setProperty('--mx', ((ev.clientX - r.left) / r.width * 2 - 1).toFixed(3));
        ensemble.style.setProperty('--my', ((ev.clientY - r.top) / r.height * 2 - 1).toFixed(3));
      });
      opening.addEventListener('pointerleave', () => { ensemble.style.setProperty('--mx', 0); ensemble.style.setProperty('--my', 0); });
    }
  }

  /* ================= ticker ================= */
  function initTicker() {
    const t = $('.ticker'); if (!t) return;
    const btn = $('.ticker-toggle', t);
    btn.addEventListener('click', () => {
      const paused = t.classList.toggle('paused');
      btn.setAttribute('aria-pressed', String(paused));
      btn.textContent = paused ? 'Play' : 'Pause';
    });
  }

  /* ================= share ================= */
  function initShare() {
    $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
      const msg = b.parentElement.querySelector('.copy-msg');
      try { await navigator.clipboard.writeText(b.dataset.copy); msg.textContent = 'Link copied.'; }
      catch { msg.textContent = b.dataset.copy; }
      setTimeout(() => { msg.textContent = ''; }, 4000);
    }));
  }

  /* ================= directory search ================= */
  function initSearch() {
    const input = $('#club-search'); if (!input) return;
    const items = $$('[data-filter] li'), empty = $('.dir-empty');
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      let shown = 0;
      items.forEach(li => { const ok = !q || li.dataset.text.includes(q); li.hidden = !ok; shown += ok; });
      empty.hidden = shown > 0;
    });
  }

  /* ================= fight picker ================= */
  function initPicker() {
    const f = $('.pick-form'); if (!f) return;
    f.addEventListener('submit', (e) => {
      const a = f.a.value, b = f.b.value, msg = $('.form-msg', f);
      msg.className = 'form-msg err';
      if (!a || !b) { e.preventDefault(); msg.textContent = 'Pick a hero for both corners.'; return; }
      if (a === b) { e.preventDefault(); msg.textContent = 'A hero can’t fight their own club. Pick two different heroes.'; return; }
    });
  }

  /* ================= rooms ================= */
  const fmtAbs = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
  function ago(ts) {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)}m ago`;
    if (s < 86400) return `${Math.round(s / 3600)}h ago`;
    return fmtAbs.format(ts);
  }
  const TELUGU = /[ఀ-౿]/;

  function initRoom(root) {
    const key = root.dataset.room;
    const sides = root.dataset.sides ? JSON.parse(root.dataset.sides) : null;
    const sideName = Object.fromEntries((sides || []).map(s => [s.slug, s.name]));
    const sideStyle = {};
    (sides || []).forEach(s => { const c = $(`.corner-pick input[value="${CSS.escape(s.slug)}"]`, root)?.closest('label'); if (c) sideStyle[s.slug] = c.getAttribute('style'); });
    const feed = $('.feed', root), state = $('.feed-state', root), form = $('.composer', root);
    const ta = form.body, count = $('.count', form), msg = $('.form-msg', form), submit = $('button[type=submit]', form);
    const replying = $('.replying', form);
    const draftKey = `utfi:draft:${key}`;
    let replyTo = null, sig = '', timer = null, failures = 0, me = null, openPanel = null;

    // keep unfinished drafts across polls and reloads
    ta.value = sessionStorage.getItem(draftKey) || '';
    const updateCount = () => { const n = [...ta.value].length; count.textContent = `${n}/${ta.maxLength}`; count.classList.toggle('over', n > ta.maxLength); };
    ta.addEventListener('input', () => { sessionStorage.setItem(draftKey, ta.value); updateCount(); });
    updateCount();
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) form.requestSubmit(); });

    // alias
    const aliasB = $('[data-alias]', form);
    const showAlias = (a) => { me = a; aliasB.textContent = a || 'a random fan name (assigned on your first post)'; };
    showAlias(null);
    $('[data-edit-alias]', form).addEventListener('click', (e) => {
      const wrap = e.target.closest('.alias');
      if (wrap.querySelector('input')) return;
      const input = el('input', { type: 'text', maxlength: 24, minlength: 2, value: me || '', 'aria-label': 'Your fan name' });
      const save = el('button', { type: 'button', class: 'btn ghost', text: 'Save' });
      const row = el('span', { class: 'alias-edit' }, input, ' ', save);
      wrap.append(row); input.focus();
      const done = async () => {
        if (save.disabled) return;
        save.disabled = true; save.textContent = 'Saving…';
        try { const d = await api('/api/me', { json: { alias: input.value } }); showAlias(d.alias); row.remove(); setMsg('Name updated. New posts will use it.'); }
        catch (err) { setMsg(err.message, true); }
        finally { save.disabled = false; save.textContent = 'Save'; }
      };
      save.addEventListener('click', done);
      input.addEventListener('keydown', (k) => { if (k.key === 'Enter') { k.preventDefault(); done(); } if (k.key === 'Escape') row.remove(); });
    });

    function setMsg(text, err = false) { msg.textContent = text; msg.className = `form-msg${err ? ' err' : ''}`; }
    function setReply(m) {
      replyTo = m;
      replying.hidden = !m;
      if (m) { $('b', replying).textContent = m.alias; ta.focus(); }
    }
    $('.cancel-reply', form).addEventListener('click', () => setReply(null));

    function renderMsg(m) {
      const li = el('li', { class: `msg${m.mine ? ' mine' : ''}${m.removed ? ' removed' : ''}`, 'data-id': m.id });
      if (m.removed) {
        li.append(el('p', { class: 'body', text: m.removed === 'moderator' ? 'This message was removed by a moderator.' : 'This message was deleted by its author.' }));
        return li;
      }
      const meta = el('div', { class: 'meta' },
        el('b', { text: m.alias }),
        m.mine ? el('span', { class: 'you', text: 'you' }) : null,
        m.side ? el('span', { class: 'badge', style: sideStyle[m.side] || '', text: `Backing ${sideName[m.side] || m.side}` }) : null,
        el('time', { datetime: new Date(m.createdAt).toISOString(), title: fmtAbs.format(m.createdAt) + ' IST', text: ago(m.createdAt) }),
      );
      const body = el('p', { class: 'body', text: m.body, lang: TELUGU.test(m.body) ? 'te' : null });
      const actions = el('div', { class: 'msg-actions' },
        el('button', { type: 'button', class: 'link', text: 'Reply', onclick: () => setReply(m) }),
        m.mine
          ? el('button', { type: 'button', class: 'link', text: 'Delete', onclick: (e) => confirmDelete(e.target, m) })
          : el('button', { type: 'button', class: 'link', text: 'Report', onclick: (e) => reportPanel(e.target, m) }),
      );
      li.append(meta, body, actions);
      return li;
    }

    function confirmDelete(btn, m) {
      const box = el('span', { class: 'inline-confirm', role: 'group', 'aria-label': 'Confirm message deletion' }, 'Delete this message? ',
        el('button', { type: 'button', class: 'link', text: 'Yes, delete', onclick: async () => {
          const controls = $$('button', box);
          controls.forEach(control => { control.disabled = true; });
          setMsg('Deleting…');
          try { await api(`/api/messages/${m.id}`, { method: 'DELETE' }); openPanel = null; setMsg('Deleted.'); await load(); ta.focus(); }
          catch (err) { setMsg(err.message, true); }
          finally { controls.forEach(control => { control.disabled = false; }); }
        } }), ' ',
        el('button', { type: 'button', class: 'link', text: 'Keep', onclick: () => { box.replaceWith(btn); openPanel = null; btn.focus(); } }));
      btn.replaceWith(box); openPanel = m.id; box.lastElementChild.focus();
    }

    function reportPanel(btn, m) {
      const sel = el('select', { 'aria-label': 'Reason for report' },
        ...['Personal attack or harassment', 'Hate or slur', 'Spoiler outside the Spoiler Room', 'Spam', 'Personal information', 'Something else'].map(r => el('option', { value: r, text: r })));
      const box = el('span', { class: 'inline-confirm' }, sel, ' ',
        el('button', { type: 'button', class: 'link', text: 'Send report', onclick: async () => {
          const controls = $$('button', box);
          controls.forEach(control => { control.disabled = true; });
          setMsg('Sending report…');
          try { await api(`/api/messages/${m.id}/report`, { json: { reason: sel.value } }); box.replaceWith(el('span', { text: 'Reported' })); setMsg('Report sent to the moderator queue.'); openPanel = null; }
          catch (err) { setMsg(err.message, true); }
          finally { controls.forEach(control => { control.disabled = false; }); }
        } }), ' ',
        el('button', { type: 'button', class: 'link', text: 'Cancel', onclick: () => { box.replaceWith(btn); openPanel = null; btn.focus(); } }));
      btn.replaceWith(box); openPanel = m.id; sel.focus();
    }

    function render(messages) {
      const s = JSON.stringify(messages);
      if (s === sig) { feed.querySelectorAll('time').forEach(t => { t.textContent = ago(Date.parse(t.dateTime)); }); return; }
      if (openPanel != null) return; // don't yank an open delete/report panel; next poll will refresh
      sig = s;
      const ids = new Set(messages.map(m => m.id));
      const tops = messages.filter(m => !ids.has(m.parentId));
      const kids = new Map();
      messages.filter(m => m.parentId).forEach(m => { if (!kids.has(m.parentId)) kids.set(m.parentId, []); kids.get(m.parentId).push(m); });
      const frag = document.createDocumentFragment();
      for (const m of tops) {
        const li = renderMsg(m);
        const ch = kids.get(m.id);
        if (ch) li.append(el('ol', { class: 'replies', 'aria-label': `Replies to ${m.alias || 'removed message'}` }, ch.map(renderMsg)));
        frag.append(li);
      }
      feed.replaceChildren(frag);
      state.replaceChildren();
      if (!tops.length) state.append(el('span', { text: sides ? 'No one has thrown the first punchline yet. Pick a corner and open the fight.' : 'The room is quiet. Start the conversation — your take goes first.' }));
    }

    async function load() {
      clearTimeout(timer);
      try {
        const d = await api(`/api/messages?room=${encodeURIComponent(key)}`);
        failures = 0;
        if (d.me !== me) showAlias(d.me);
        render(d.messages);
      } catch (err) {
        failures++;
        if (!sig) {
          state.replaceChildren(el('span', { text: `Couldn’t load the conversation. ${err.message}` }), el('button', { type: 'button', class: 'btn ghost', text: 'Retry', onclick: () => { state.replaceChildren(el('span', { class: 'spinner' }), ' Loading…'); load(); } }));
        } else if (failures === 2) {
          setMsg('Connection hiccup — new messages may be delayed. Retrying…', true);
        }
      }
      schedule();
    }
    function schedule() {
      clearTimeout(timer);
      if (document.hidden) return;
      timer = setTimeout(load, Math.min(4000 * Math.pow(2, Math.max(0, failures - 1)), 30000));
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); else clearTimeout(timer); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submit.disabled) return;
      const body = ta.value.trim();
      const side = sides ? form.side.value : undefined;
      if (!body) { setMsg('Write something first.', true); ta.focus(); return; }
      if ([...body].length > ta.maxLength) { setMsg(`Keep it under ${ta.maxLength} characters.`, true); return; }
      if (sides && !side) { setMsg('Pick your corner before posting.', true); $('.corners input', form).focus(); return; }
      ta.readOnly = true; submit.disabled = true; submit.textContent = 'Posting…'; setMsg('');
      try {
        const post = { room: key, body, side, parentId: replyTo?.id };
        const fingerprint = JSON.stringify(post);
        const previous = JSON.parse(sessionStorage.getItem(draftKey + ':attempt') || 'null');
        const requestId = previous?.fingerprint === fingerprint ? previous.requestId : crypto.randomUUID();
        sessionStorage.setItem(draftKey + ':attempt', JSON.stringify({ fingerprint, requestId }));
        await api('/api/messages', { json: { ...post, requestId } });
        sessionStorage.removeItem(draftKey + ':attempt');
        ta.value = ''; sessionStorage.removeItem(draftKey); updateCount(); setReply(null);
        setMsg('Posted.');
        await load();
        feed.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: reduceMQ.matches ? 'auto' : 'smooth' });
      } catch (err) {
        setMsg(err.message, true); // draft stays in the box
      } finally {
        ta.readOnly = false; submit.disabled = false; submit.textContent = 'Post';
      }
    });

    load();
  }

  /* ================= daily poll ================= */
  function initPoll() {
    const form = $('.poll'); if (!form) return;
    const msg = $('.poll-msg', form), heading = $('#daily-h');
    let key = form.dataset.poll;
    function paint(p) {
      key = p.key; form.dataset.poll = p.key; heading.textContent = p.question;
      const total = p.counts.reduce((a, b) => a + b, 0);
      $$('.poll-opt', form).forEach((b, i) => {
        $('.poll-label', b).textContent = p.options[i];
        const n = p.counts[i] || 0, pct = total ? Math.round(n / total * 100) : 0;
        b.style.setProperty('--w', `${pct}%`);
        $('.poll-count', b).textContent = total ? `${pct}% · ${n} vote${n === 1 ? '' : 's'}` : '0 votes';
        b.setAttribute('aria-pressed', String(p.mine === i));
        b.setAttribute('aria-label', `${p.options[i]}: ${n} vote${n === 1 ? '' : 's'}${p.mine === i ? ', your pick' : ''}`);
      });
      msg.textContent = p.mine == null ? `${total} fan${total === 1 ? '' : 's'} voted so far. Tap to vote.` : `${total} fan${total === 1 ? '' : 's'} voted. You can switch sides until midnight IST.`;
    }
    $$('.poll-opt', form).forEach(b => b.addEventListener('click', async () => {
      const options = $$('.poll-opt', form);
      options.forEach(option => { option.disabled = true; });
      msg.textContent = 'Saving vote…';
      try { paint(await api('/api/poll', { json: { key, choice: Number(b.dataset.choice) } })); }
      catch (err) { if (err.data?.poll) paint(err.data.poll); msg.textContent = err.message; }
      finally { options.forEach(option => { option.disabled = false; }); }
    }));
    const options = $$('.poll-opt', form);
    options.forEach(option => { option.disabled = true; });
    api('/api/poll').then(paint).catch(err => { msg.textContent = `Couldn’t load totals: ${err.message}`; })
      .finally(() => options.forEach(option => { option.disabled = false; }));
  }

  /* ================= moderation ================= */
  function initMod() {
    const login = $('.mod-login'); if (!login) return;
    const list = $('.mod-list'), msg = $('.mod .form-msg');
    let token = '';
    $('[data-show-token]', login).addEventListener('click', e => {
      const show = login.token.type === 'password';
      login.token.type = show ? 'text' : 'password';
      e.target.textContent = show ? 'Hide token' : 'Show token';
      e.target.setAttribute('aria-pressed', String(show));
    });
    async function refresh() {
      const submit = $('button[type=submit]', login);
      if (submit.disabled) return;
      submit.disabled = true; msg.textContent = 'Loading queue…';
      try {
        const { reports } = await api('/api/mod/reports', { token });
        login.token.value = '';
        login.hidden = true;
        msg.textContent = reports.length ? `${reports.length} open report${reports.length === 1 ? '' : 's'}.` : 'Queue is clear.';
        const seen = new Set();
        list.replaceChildren(...reports.filter(r => !seen.has(r.message_id) && seen.add(r.message_id)).map(r => el('li', {},
          el('p', { class: 'meta' }, el('b', { text: r.alias }), ` in ${r.room} · ${r.open_count} report(s) · latest reason: ${r.reason}`),
          el('p', { class: 'body', text: r.body }),
          r.deleted_at ? el('p', { text: '(already deleted by author)' }) : null,
          el('div', { class: 'actions' },
            el('button', { class: 'btn', type: 'button', text: 'Hide message', onclick: () => act(r.message_id, 'hide') }),
            el('button', { class: 'btn ghost', type: 'button', text: 'Dismiss', onclick: () => act(r.message_id, 'dismiss') })))));
      } catch (err) { login.hidden = false; msg.textContent = err.message; }
      finally { submit.disabled = false; }
    }
    async function act(id, action) {
      if (action === 'hide' && !window.confirm('Hide this message from its room?')) return;
      const controls = $$('button', list);
      controls.forEach(control => { control.disabled = true; });
      msg.textContent = 'Updating report…';
      try { await api(`/api/mod/messages/${id}`, { json: { action }, token }); await refresh(); }
      catch (e) { msg.textContent = e.message; }
      finally { controls.forEach(control => { control.disabled = false; }); }
    }
    // owner stats: numbers only, refreshed every 30 seconds while the tab is open
    const statsBox = $('.mod-stats');
    let statsTimer = null;
    const fmt = (n) => Number(n).toLocaleString('en-IN');
    const tile = (label, value, note) => el('div', { class: 'stat-tile poster-card' },
      el('span', { class: 'stat-label', text: label }), el('b', { class: 'stat-value', text: fmt(value) }), note ? el('small', { text: note }) : null);
    async function loadStats() {
      try {
        const s = await api('/api/mod/stats', { token });
        statsBox.hidden = false; $('.mod-queue-h').hidden = false;
        $('[data-tiles]', statsBox).replaceChildren(
          tile('Online now', s.online.total, `${s.online.members} signed in · ${s.online.guests} guests · last ${s.online.windowMinutes} min`),
          tile('Accounts', s.accounts.total, `Google ${s.accounts.google} · X ${s.accounts.x} · Email ${s.accounts.password}`),
          tile('New accounts', s.accounts.new24h, `last 24 h · ${s.accounts.new7d} this week`),
          tile('Signed in', s.signedIn.now, `${s.signedIn.signIns24h} sign-ins in 24 h`),
          tile('Guest fans', s.activity.guests, 'posted, voted or picked a name'),
          tile('Posts', s.activity.posts, `${s.activity.posts24h} in 24 h by ${s.activity.posters24h} fans`),
          tile('Daily Battle votes', s.activity.votesToday, 'today'),
          tile('Open reports', s.activity.openReports));
        const max = Math.max(1, ...s.signupsPerDay.map(d => d.n));
        $('[data-bars]', statsBox).replaceChildren(...(s.signupsPerDay.length ? s.signupsPerDay.map(d => el('div', { class: 'bar-row' },
          el('span', { text: d.day.slice(5) }), el('i', { style: `width:${Math.max(4, (d.n / max) * 100)}%` }), el('b', { text: fmt(d.n) })))
          : [el('p', { class: 'hint', text: 'No sign-ups yet.' })]));
        $('[data-rooms]', statsBox).replaceChildren(...(s.topRooms24h.length ? s.topRooms24h.map(r => el('li', {}, el('span', { text: r.room }), el('b', { text: fmt(r.n) })))
          : [el('li', { class: 'hint', text: 'No posts in the last day.' })]));
        $('[data-recent]', statsBox).replaceChildren(...(s.recentSignups.length ? s.recentSignups.map(u => el('li', {},
          el('a', { href: `/u/${u.handle}`, text: `${u.name} (@${u.handle})` }), el('small', { text: `${u.via} · ${new Date(u.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` })))
          : [el('li', { class: 'hint', text: 'No accounts yet.' })]));
        $('.stats-updated', statsBox).textContent = `Updated ${new Date(s.generatedAt).toLocaleTimeString('en-IN')} · refreshes every 30 s`;
      } catch (err) {
        if (err.status === 401) { clearInterval(statsTimer); statsTimer = null; statsBox.hidden = true; }
      }
    }
    function openDashboard() {
      refresh(); loadStats();
      clearInterval(statsTimer); statsTimer = setInterval(() => { if (!document.hidden) loadStats(); }, 30_000);
    }
    login.addEventListener('submit', (e) => { e.preventDefault(); token = login.token.value; openDashboard(); });
    if ($('.mod[data-owner]')) openDashboard(); // the owner's signed-in account opens it without a token

  }

  /* ================= sign in / sign up ================= */
  function initAuth() {
    const screen = $('.auth-screen'); if (!screen) return;
    const form = $('#auth-form'), msg = $('.form-msg', form), submit = $('.auth-submit', form);
    const picked = $('[data-picked]', screen), next = screen.dataset.next || '';
    let mode = screen.dataset.mode;

    function setMode(m, push) {
      mode = m; screen.dataset.mode = m;
      $$('[data-for]', screen).forEach(n => {
        const on = n.dataset.for === m;
        n.hidden = !on;
        $$('input', n).forEach(i => { i.disabled = !on; });
      });
      $$('.auth-tabs a', screen).forEach(a => { if (a.dataset.modeLink === m) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      form.password.autocomplete = m === 'signup' ? 'new-password' : 'current-password';
      document.title = m === 'signup' ? 'Join United TFI' : 'Sign in — United TFI';
      msg.textContent = ''; msg.className = 'form-msg';
      if (push) history.replaceState(null, '', `/${m}${next ? `?next=${encodeURIComponent(next)}` : ''}`);
    }
    $$('[data-mode-link]', screen).forEach(a => a.addEventListener('click', (e) => {
      e.preventDefault(); setMode(a.dataset.modeLink, true);
      (mode === 'signup' ? form.displayName : form.login).focus();
    }));

    // the cinema: the screen plays each hero like a trailer until you pick one from the film strip
    const cinema = $('[data-screen]', screen), slides = $$('.slide', screen), frames = $$('.frame', screen);
    const marquee = $('[data-marquee]', screen);
    let shown = 0, chosen = -1, cycle = null;
    function project(i) {
      shown = i;
      slides.forEach((s, k) => s.classList.toggle('is-on', k === i));
      frames.forEach((f, k) => f.classList.toggle('is-preview', k === i && chosen < 0));
      screen.setAttribute('style', frames[i].getAttribute('style'));
      marquee.textContent = $('span', frames[i]).textContent;
    }
    const stopCycle = () => { clearInterval(cycle); cycle = null; };
    if (!reduceMQ.matches) cycle = setInterval(() => project((shown + 1) % slides.length), 3800);
    frames.forEach((f, i) => {
      f.addEventListener('pointerenter', () => { if (chosen < 0) { stopCycle(); project(i); } });
      $('input', f).addEventListener('change', () => {
        stopCycle(); chosen = i; project(i);
        const name = $('span', f).textContent;
        picked.textContent = name;
        $('[data-ticket-name]', cinema).textContent = `${name} Fan`;
        $('[data-ticket-seat]', cinema).textContent = `Row F · Seat ${f.dataset.seat} · FDFS`;
        cinema.classList.remove('picked'); void cinema.offsetWidth; cinema.classList.add('picked');
      });
    });
    $('.filmstrip', screen).addEventListener('pointerleave', () => { if (chosen >= 0) project(chosen); });

    // handle: suggest from display name until the fan edits it
    let handleTouched = false;
    form.handle.addEventListener('input', () => { handleTouched = true; form.handle.value = form.handle.value.toLowerCase().replace(/[^a-z0-9_]/g, ''); });
    form.displayName.addEventListener('input', () => {
      if (!handleTouched) form.handle.value = form.displayName.value.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 20);
    });

    const tog = $('.pw-toggle', form);
    tog.addEventListener('click', () => {
      const show = form.password.type === 'password';
      form.password.type = show ? 'text' : 'password';
      tog.textContent = show ? 'Hide' : 'Show'; tog.setAttribute('aria-pressed', String(show));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      $$('[aria-invalid]', form).forEach(i => i.removeAttribute('aria-invalid'));
      const bad = $$('input:not([disabled]):not([type=radio])', form).find(i => !i.checkValidity());
      msg.className = 'form-msg err';
      if (bad) {
        bad.setAttribute('aria-invalid', 'true'); bad.focus();
        msg.textContent = bad.name === 'password' ? 'Passwords need at least 8 characters.' : bad.name === 'email' ? 'Enter a valid email address.' : 'Fill in the highlighted field.';
        return;
      }
      const fav = $('.auth-hero input:checked', screen)?.value || null;
      const body = mode === 'signup'
        ? { displayName: form.displayName.value, handle: form.handle.value, email: form.email.value, password: form.password.value, favHero: fav, next }
        : { login: form.login.value, password: form.password.value, next };
      submit.disabled = true; msg.className = 'form-msg'; msg.textContent = mode === 'signup' ? 'Saving your seat…' : 'Signing you in…';
      try {
        const d = await api(`/api/auth/${mode}`, { json: body });
        msg.textContent = mode === 'signup' ? `Welcome, ${d.user.displayName}!` : 'Welcome back!';
        location.assign(d.next || '/profile');
      } catch (err) {
        msg.className = 'form-msg err'; msg.textContent = err.message;
        const f = err.data?.field && form[err.data.field]; if (f) { f.setAttribute('aria-invalid', 'true'); f.focus(); }
        submit.disabled = false;
      }
    });
  }

  /* ================= settings ================= */
  function initSettings() {
    const page = $('.settings-page'); if (!page) return;
    const say = (box, text, err) => { box.className = `form-msg${err ? ' err' : ''}`; box.textContent = text; };
    const send = async (form, fn) => {
      const box = $('.form-msg', form), btn = $('button[type=submit]', form);
      if (btn) btn.disabled = true;
      try { await fn(box); } catch (err) { say(box, err.message, true); } finally { if (btn) btn.disabled = false; }
    };
    const bio = $('[data-settings=profile] textarea[name=bio]'), cnt = $('[data-count]');
    bio?.addEventListener('input', () => { cnt.textContent = [...bio.value].length; });

    $$('form[data-settings]', page).forEach(form => form.addEventListener('submit', (e) => {
      e.preventDefault();
      const kind = form.dataset.settings, v = (n) => form.elements[n]?.value ?? '';
      send(form, async (box) => {
        if (kind === 'profile') {
          const d = await api('/api/account/profile', { method: 'PATCH', json: { displayName: v('displayName'), handle: v('handle'), bio: v('bio'), location: v('location'), favHero: v('favHero') || null } });
          say(box, 'Profile saved.');
          $('.settings-head h1').textContent = d.user.displayName;
          $$('.settings-head .profile-handle a, .nav-me').forEach(a => { a.href = a.classList.contains('nav-me') ? '/profile' : `/u/${d.user.handle}`; });
          $('.settings-head .profile-handle a').textContent = `@${d.user.handle}`;
          const me = $('.nav-me span:last-child'); if (me) me.textContent = `@${d.user.handle}`;
        } else if (kind === 'email') {
          await api('/api/account/email', { json: { email: v('email'), password: v('password') } });
          if (form.elements.password) form.elements.password.value = '';
          say(box, 'Email updated. Other devices were signed out.');
        } else if (kind === 'password') {
          if (v('next') !== v('confirm')) return say(box, 'The new passwords don’t match.', true);
          await api('/api/account/password', { json: { current: v('current'), next: v('next') } });
          form.reset(); say(box, 'Password saved. Other devices were signed out.');
          if (!form.elements.current) setTimeout(() => location.reload(), 900);
        } else if (kind === 'delete') {
          if (!window.confirm('Delete your United TFI account for good?')) return;
          await api('/api/account', { method: 'DELETE', json: { confirm: v('confirm'), password: v('password'), removePosts: form.elements.removePosts.checked } });
          location.assign('/');
        }
      });
    }));

    const prefs = $('[data-settings=preferences]');
    prefs?.addEventListener('change', () => send(prefs, async (box) => {
      const c = (n) => prefs.elements[n].checked;
      await api('/api/account/preferences', { json: { showActivity: c('showActivity'), reduceMotion: c('reduceMotion'), blurSpoilers: c('blurSpoilers') } });
      document.body.classList.toggle('calm', c('reduceMotion'));
      document.body.classList.toggle('blur-spoilers', c('blurSpoilers'));
      say(box, 'Saved.');
    }));

    $$('[data-disconnect]', page).forEach(b => b.addEventListener('click', async () => {
      const box = $('[data-conn-msg]');
      b.disabled = true;
      try { await api(`/api/account/connections/${b.dataset.disconnect}`, { method: 'DELETE' }); location.reload(); }
      catch (err) { say(box, err.message, true); b.disabled = false; }
    }));
    $('[data-signout]', page)?.addEventListener('click', async () => { await api('/api/auth/signout', { json: {} }).catch(() => {}); location.assign('/'); });
    $('[data-signout-others]', page)?.addEventListener('click', async (e) => {
      const box = $('#sessions .form-msg');
      try { await api('/api/auth/signout-others', { json: {} }); say(box, 'Signed out everywhere else.'); }
      catch (err) { say(box, err.message, true); }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initAuth(); initSettings();
    // Spoiler Room blur preference: tap to reveal one message
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.blur-spoilers .spoilers .feed .body'); if (b) b.classList.add('unblurred');
    });
    const menu = $('.menu-toggle'), nav = $('#site-nav'), narrow = matchMedia('(max-width: 760px)');
    if (!menu) return; // full-screen pages have no site nav
    function closeMenu() {
      menu.hidden = !narrow.matches;
      nav.hidden = narrow.matches;
      menu.setAttribute('aria-expanded', 'false');
    }
    closeMenu();
    narrow.addEventListener('change', closeMenu);
    menu.addEventListener('click', () => {
      nav.hidden = !nav.hidden;
      menu.setAttribute('aria-expanded', String(!nav.hidden));
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && narrow.matches && !nav.hidden) { closeMenu(); menu.focus(); }
    });
    document.addEventListener('click', e => {
      if (narrow.matches && (!e.target.closest('.nav') || e.target.closest('#site-nav a'))) closeMenu();
    });
    initScroll(); initTicker(); initShare(); initSearch(); initPicker(); initPoll(); initMod();
    $$('.room').forEach(initRoom);
  });
})();
