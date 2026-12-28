'use strict';
// The browser window that this panel or page is in does the work.
window.wren = { H: {}, cmd: (n, a) => window.browsingContext.topChromeWindow.Wren.cmd(n, a), on(c, f) { this.H[c] = f; } };
const P = {
  back: 'M10 3 5 8l5 5', fwd: 'm6 3 5 5-5 5', plus: 'M8 3v10M3 8h10', x: 'm4 4 8 8M12 4l-8 8', reload: 'M13 8a5 5 0 1 1-1.6-3.7M13 2.5v3h-3',
  split: 'M2.5 3.5h11v9h-11zM8 3.5v9', down: 'M8 2.5v8M4.5 7.5 8 11l3.5-3.5M3 13.5h10', menu: 'M3 5h10M3 8h10M3 11h10',
  shield: 'M8 1.8 13 3.6v4c0 3.2-2 5.4-5 6.6-3-1.2-5-3.4-5-6.6v-4z', shieldoff: 'M8 1.8 13 3.6v4c0 3.2-2 5.4-5 6.6-3-1.2-5-3.4-5-6.6v-4zM3 13 13 3',
  sound: 'M3 6.2v3.6h2L8.5 13V3L5 6.2zM11 5.6a3.4 3.4 0 0 1 0 4.8', mute: 'M3 6.2v3.6h2L8.5 13V3L5 6.2zM11 6.5l3 3M14 6.5l-3 3',
  search: 'M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM10.4 10.4 13.5 13.5', star: 'm8 2 1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1L2 6.3l4.2-.5z',
  clock: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM8 5v3.2l2 1.3', globe: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM2.5 8h11M8 2.5c-4 3.6-4 7.4 0 11 4-3.6 4-7.4 0-11',
  file: 'M4 2h5l3 3v9H4zM9 2v3h3', folder: 'M2 4.5h4l1.2 1.5H14v7H2z', pause: 'M6 4v8M10 4v8', play: 'm5.5 3.5 6 4.5-6 4.5z', up: 'm4 10 4-4 4 4', dn: 'm4 6 4 4 4-4', trash: 'M3 4.5h10M6.5 4.5v-2h3v2M4.5 4.5l.6 9h5.8l.6-9', tab: 'M2.5 4h11v8.5h-11zM2.5 6.5h11',
  mask: 'M2 6c2-1 4-1 6 0 2-1 4-1 6 0 0 4-1.5 5.5-3.3 5.5C9.300 11.500 9 10 8 10s-1.300 1.500-2.700 1.500C3.500 11.500 2 10 2 6z',
  load: 'M8 2.500a5.500 5.500 0 1 1-5.500 5.500', lock: 'M4 7.500h8v6H4zM5.500 7.500V5a2.500 2.500 0 0 1 5 0v2.500', open: 'M8 2.500 14 13H2zM8 6.500v3M8 11.200v.100', gear: 'M3 5h6M12 5h1M3 11h1M7 11h6M10.500 3.500v3M5.500 9.500v3',
  ribbon: 'M4.500 2.500h7a.7.7 0 0 1 .7.7V13.500L8 10.800l-4.200 2.700V3.200a.7.7 0 0 1 .7-.7z', key: 'M10.200 2.800a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8 8l-5 5M4.800 11.200l1.700 1.700', dots: 'M3.500 7.200a.8.8 0 1 0 0 1.600.8.8 0 0 0 0-1.600zM8 7.200a.8.8 0 1 0 0 1.600.8.8 0 0 0 0-1.600zM12.500 7.200a.8.8 0 1 0 0 1.600.8.8 0 0 0 0-1.600z',
  wren: 'M2.500 9.500c2 .3 3-.7 4-2.500 1.200-2.300 2.700-3.500 4.700-3.500 1.200 0 1.900.7 2 1.500l1.300.6-1.300.7c0 3.700-2.300 6.200-5.700 6.200-2.500 0-4.200-1.200-5-3z', eye: 'M1.500 8c2-3 4-4.300 6.500-4.300S12.500 5 14.500 8c-2 3-4 4.300-6.500 4.300S3.500 11 1.500 8zM8 6.300a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400z', pen: 'M10.700 3l2.300 2.300-7.500 7.500-3 .7.700-3z', copy: 'M6 6h7v7.500H6zM3 10V2.500h7',
  camera: 'M2.500 5.500V4a1.500 1.500 0 0 1 1.500-1.500h1.500M10.500 2.500H12A1.500 1.500 0 0 1 13.500 4v1.500M13.500 10.500V12a1.500 1.500 0 0 1-1.500 1.500h-1.500M5.500 13.500H4A1.500 1.500 0 0 1 2.500 12v-1.500M8 5.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z', more: 'M4 4.500 7.500 8 4 11.500M8.500 4.500 12 8l-3.500 3.500', hist: 'M3 5.200A5.500 5.500 0 1 1 2.500 8M2.600 2.600v2.800h2.800M8 5.200V8l2 1.300',
};
const ico = (n, c = '') => `<svg viewBox="0 0 16 16" class="${c}" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const host = (u) => { try { const x = new URL(u); return x.host.replace(/^www\./, '') || decodeURIComponent(x.pathname.split('/').pop()); } catch { return u; } };
const fav = (i, n = 'globe') => /^(data:image\/|page-icon:|chrome:|moz-extension:)/.test(i || '') ? `<img class="fav" src="${esc(i)}" alt="">` : `<i class="fav">${ico(n)}</i>`;
const cmd = (n, a) => window.wren.cmd(n, a);
// Update a container to match new HTML while keeping existing nodes, so clicks, focus and scroll survive live updates.
function morph(el, html) {
  diff(el, new DOMParser().parseFromString('<!doctype html><body>' + html, 'text/html').body);
}
function diff(a, b) {
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => {
    const o = x[i];
    if (!o) return a.appendChild(n);
    if (o.nodeName !== n.nodeName || (o.dataset?.key !== n.dataset?.key)) return o.replaceWith(n);
    if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
    if (n.nodeType !== 1) return;
    for (const { name, value } of [...n.attributes]) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
    for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
    if (o.nodeName === 'SELECT' && document.activeElement === o) return;
    if (o.nodeName === 'INPUT') { if (o.type === 'checkbox') o.checked = n.hasAttribute('checked'); } else diff(o, n);
  });
  x.slice(y.length).forEach((o) => o.remove());
}
