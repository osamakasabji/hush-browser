'use strict';
const card = document.getElementById('card'); let d = null, sel = 0, q = '', arm = '', making = false, peek = false, tab = 'tabs', chosen = -1, aud = false;
const clock = (t) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }), dayOf = (t) => { const x = new Date(t).toDateString(); return x === new Date().toDateString() ? 'Today' : x === new Date(Date.now() - 864e5).toDateString() ? 'Yesterday' : new Date(t).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }); }, when = (t) => Date.now() - t < 864e5 && dayOf(t) === 'Today' ? clock(t) : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const mod = () => d.state.mac ? '⌘' : 'Ctrl+', shift = () => d.state.mac ? '⇧⌘' : 'Ctrl+Shift+';
const size = (n) => n < 1000 ? n + ' B' : n < 1e6 ? Math.round(n / 1e3) + ' KB' : n < 1e9 ? (n / 1e6).toFixed(1) + ' MB' : (n / 1e9).toFixed(2) + ' GB';
const btn = (c, label, key, ic, a) => `<button class="row" data-c="${c}"${a !== undefined ? ` data-a='${esc(JSON.stringify(a))}'` : ''}>${ic ? ico(ic) : ''}<span class="t">${label}</span>${key ? `<span class="k">${key}</span>` : ''}</button>`;
const V = {
  menu() {
    const s = d.state, web = d.web;
    return `<div class="scroll">${s.up === 'ready' ? btn('upNow', 'Restart to update Hush') + '<hr>' : ''}${btn('newTab', 'New tab', mod() + 'T')}${btn('newWindow', 'New window', mod() + 'N')}${btn('newPrivate', 'New private window', shift() + 'N')}<hr>
    ${btn('own', 'History', mod() + (d.state.mac ? 'Y' : 'H'), '', 'history')}${btn('panel', 'Downloads', mod() + 'J', '', { type: 'downloads', width: 360, right: 1e5 })}${btn('own', 'Bookmarks', shift() + 'O', '', 'bookmarks')}${btn('own', 'Passwords', '', '', 'passwords')}<hr>
    ${web ? `<div class="row"><span class="t">Zoom</span><span class="zoom"><button data-c="zoom" data-a="-0.5" aria-label="Zoom out">−</button><button data-c="zoom" data-a="0" title="Actual size">${d.zoom}%</button><button data-c="zoom" data-a="0.5" aria-label="Zoom in">+</button></span></div>${btn('find', 'Find in page', mod() + 'F')}${btn('shot', 'Screenshot', shift() + 'U')}${btn('print', 'Print…', mod() + 'P')}${d.reader ? btn('reader', 'Reader view', d.state.mac ? '⌥⌘R' : 'Ctrl+Alt+R') : ''}${btn('pip', 'Pop out video')}<hr>` : ''}
    ${btn('own', 'Settings', mod() + ',', '', 'settings')}${btn('about', 'About Hush')}${btn('quit', d.state.mac ? 'Quit Hush' : 'Exit', d.state.mac ? '⌘Q' : '')}</div>`;
  },
  downloads() {
    const l = d.downloads, done = l.some((x) => x.state !== 'progressing');
    return `<div class="head"><b>Downloads</b><button class="btn" data-c="dlFolder">Open folder</button><button class="btn" data-c="dlClear" ${done ? '' : 'disabled'} title="Empties this list. The files stay.">Clear list</button></div>${l.length ? '' : '<div class="empty">Nothing downloaded yet.</div>'}<div class="scroll">${l.map((x) => {
      const live = x.state === 'progressing', p = x.total ? Math.round(x.got / x.total * 100) : 0, ok = x.state === 'completed' && !x.missing;
      const sub = live ? `${x.paused ? 'Paused, ' : x.stalled ? 'Connection lost, ' : ''}${size(x.got)}${x.total ? ' of ' + size(x.total) : ''}` : x.state === 'cancelled' ? 'Stopped' : x.state === 'interrupted' ? 'Did not finish' : x.missing ? 'Moved or deleted' : `${size(x.got)}, ${esc(host(x.url).slice(0, 60))}${x.end ? ', ' + when(x.end) : ''}`;
      const b = (c, i, t) => `<button class="ib" data-c="${c}" data-a="${x.id}" title="${t}" aria-label="${t}">${ico(i)}</button>`;
      return `<div class="item two ${x.missing ? 'gone' : ''}" data-key="${x.id}">${ico('file')}<button class="open" data-c="${ok ? 'dlOpen' : ''}" data-a="${x.id}" title="${esc(x.name)}"><span class="t">${esc(x.name)}</span><span class="sub">${sub}</span>${live ? `<span class="prog"><i style="width:${p}%"></i></span>` : ''}</button>${live ? b('dlPause', x.paused ? 'play' : 'pause', x.paused ? 'Continue' : 'Pause') : ok ? b('dlFolder', 'folder', 'Show in folder') : b('dlRetry', 'reload', 'Try again')}${b('dlRemove', 'x', live ? 'Stop' : 'Remove from list')}</div>`;
    }).join('')}</div>`;
  },
  history() {
    let day = ''; const rows = d.history.map((x) => { const k = dayOf(x.d), h = k !== day ? `<div class="lab">${day = k}</div>` : ''; return `${h}<div class="item" data-key="${esc(x.u)}">${fav(x.i)}<button class="open" data-c="openUrl" data-a='${esc(JSON.stringify({ u: x.u }))}' title="${esc((x.t || '') + '\n' + x.u)}"><span class="t">${esc(x.t || host(x.u))}</span></button><span class="k">${clock(x.d)}</span><button class="ib" data-c="unvisit" data-a='${esc(JSON.stringify(x.u))}' title="Remove" aria-label="Remove">${ico('x')}</button></div>`; }).join('');
    return `<div class="head"><b>History</b><button class="btn" data-c="own" data-a='"history"'>Show all</button>${d.history.length ? `<button class="btn" data-arm="clearHistory">${arm === 'clearHistory' ? 'Click again to clear' : 'Clear'}</button>` : ''}</div>${rows ? `<div class="scroll">${rows}</div>` : '<div class="empty">No history yet.</div>'}`;
  },
  bookmark() {
    const m = d.mark; if (!m) return '<div class="empty">Bookmark removed.</div>';
    return `<div class="form"><b>${d.fresh ? 'Bookmark added' : 'Edit bookmark'}</b><label>Name<input id="mname" value="${esc(m.t)}"></label><label>Folder${making ? '<input id="mnew" placeholder="New folder name">' : `<select id="mfold">${d.folders.map((f) => `<option value="${f.id}" ${f.id === m.f ? 'selected' : ''}>${'\u2003'.repeat(f.d)}${esc(f.t)}</option>`).join('')}<option value="new">New folder…</option></select>`}</label><div class="end"><button class="btn" id="mdel">Remove</button><button class="btn main" id="mok">Done</button></div></div>`;
  },
  tabs() {
    const w = q.toLowerCase().split(/\s+/), hit = (t, u) => w.every((x) => (t + ' ' + u).toLowerCase().includes(x)), l = d.state.tabs.filter((t) => hit(t.title, t.url)), c = d.closed.map((x, n) => ({ ...x, n })).filter((x) => hit(x.t || '', x.u)); V.list = [...l.map((t) => ['activate', t.id]), ...c.map((x) => ['reopen', x.n])]; sel = Math.max(0, Math.min(sel, V.list.length - 1));
    return `<input class="field" placeholder="Search tabs" aria-label="Search tabs"><div class="scroll">${l.length ? '<div class="lab">Open tabs</div>' : ''}${l.map((t, i) => `<div class="item two ${i === sel ? 'sel' : ''}" data-key="${t.id}">${fav(t.favicon)}<button class="open" data-c="activate" data-a="${t.id}"><span class="t">${esc(t.title)}</span><span class="sub">${esc(t.url ? host(t.url) : '')}</span></button><button class="ib" data-c="close" data-a="${t.id}" title="Close tab" aria-label="Close tab">${ico('x')}</button></div>`).join('')}${c.length ? '<div class="lab">Recently closed</div>' : ''}${c.map((x, i) => `<div class="item two ${i + l.length === sel ? 'sel' : ''}" data-key="c${x.n}">${fav('')}<button class="open" data-c="reopen" data-a="${x.n}"><span class="t">${esc(x.t || host(x.u))}</span><span class="sub">${esc(host(x.u))}</span></button></div>`).join('')}${V.list.length ? '' : '<div class="empty">No tab matches.</div>'}</div>`;
  },
};
function draw() {
  if (!d) return; document.documentElement.className = d.state.priv ? 'priv' : '';
  morph(card, V[d.type]());
  // Natural height: fixed parts plus the full scroll content, so the panel is only as tall as it needs to be.
  let h = 0; for (const c of card.children) h += c.classList.contains('scroll') && c.children.length ? [...c.children].reduce((a, x) => Math.max(a, x.offsetTop + x.offsetHeight), 0) - c.offsetTop + 5 : c.offsetHeight;
  h = Math.min(Math.ceil(h), 620); if (h !== draw.h || d.type !== draw.t) { draw.h = h; draw.t = d.type; cmd('size', { type: d.type, h }); }
}
wren.on('focus', () => { const f = card.querySelector('.field, #mname'); if (f) { f.focus(); f.select(); } else card.focus(); });
wren.on('show', (x) => { d = x; sel = 0; q = ''; arm = ''; making = peek = aud = false; tab = 'tabs'; chosen = -1; draw.h = 0; card.replaceChildren(); draw(); const f = card.querySelector('.field, #mname'); if (f) { f.focus(); f.select(); } else if (!['suggest', 'drop', 'savepw', 'accounts'].includes(d.type)) { card.tabIndex = -1; card.focus(); } });
wren.on('state', (x) => { if (!d || x.type !== d.type) return; d = x; draw(); });
wren.on('key', (i) => { sel = i; draw(); });
card.oninput = (e) => { if (e.target.matches('.field')) { q = e.target.value.trim(); sel = 0; draw(); } };
card.onchange = (e) => { const t = e.target; if ('shield' in t.dataset) cmd('shields', t.checked); else if (t.id === 'saud') aud = t.checked; else if (t.id === 'mfold') { if (t.value === 'new') { making = true; draw(); card.querySelector('#mnew').focus(); } else cmd('editMark', { id: d.mark.id, t: V2('mname'), f: +t.value }); } };
const V2 = (i) => card.querySelector('#' + i)?.value, done = async () => { if (d.mark) await cmd('editMark', { id: d.mark.id, t: V2('mname'), ...(making && V2('mnew')?.trim() ? { newFolder: V2('mnew').trim() } : {}) }); cmd('hide'); };
card.onpointerdown = (e) => { const p = e.target.closest('[data-pick]'); if (p) { e.preventDefault(); return void cmd('pwPick', +p.dataset.pick); } const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); cmd('pick', d.suggest[+b.dataset.i]); } };
card.onclick = async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const x = d.items; switch (b.id) { case 'mdel': await cmd('unmark', d.mark.id); return cmd('hide'); case 'mok': return done(); case 'peek': { const i = card.querySelector('#pp'), v = i.value; peek = !peek; draw(); card.querySelector('#pp').value = v; return; } case 'psave': return cmd('pwSave', { u: V2('pu'), p: V2('pp') }); case 'pnever': return cmd('pwNever'); case 'sgo': { const s = x[tab][chosen]; return cmd('shareWith', { k: s.k, id: s.id, audio: aud && tab !== 'windows' }); } }
  if (b.dataset.tab) { tab = b.dataset.tab; chosen = -1; return draw(); } if (b.dataset.src) { chosen = +b.dataset.src; return draw(); }
  if (b.dataset.arm) { const a = b.dataset.arm; if (arm === a) { arm = ''; await cmd(a); arm = 'done:' + a; } else arm = a; return draw(); }
  if (!b.dataset.c) return; const a = b.dataset.a !== undefined ? JSON.parse(b.dataset.a) : undefined;
  if (b.dataset.c === 'openUrl' && (e.ctrlKey || e.metaKey)) a.tab = true; cmd(b.dataset.c, a);
};
onkeydown = (e) => {
  if (e.key === 'Escape') return cmd(d?.type === 'savepw' ? 'pwLater' : 'hide');
  if (e.key === 'Enter' && e.target.matches('#mname,#mnew')) return done(); if (e.key === 'Enter' && e.target.matches('#pu,#pp')) return cmd('pwSave', { u: V2('pu'), p: V2('pp') });
  if (d?.type === 'tabs') { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + V.list.length) % V.list.length; draw(); card.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }); } else if (e.key === 'Enter' && V.list[sel] && e.target.matches('.field')) cmd(...V.list[sel]); }
  else if (!e.target.matches('input,select') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const f = [...card.querySelectorAll('button:not(:disabled),input,select')], i = f.indexOf(document.activeElement); f[(i + (e.key === 'ArrowDown' ? 1 : -1) + f.length) % f.length]?.focus(); }
};

wren.ready = true;
