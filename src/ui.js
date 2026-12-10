// Small UI kit shared by every screen.
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const P = {
  back: '<path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  chev: '<path d="M9 18l6-6-6-6"/>',
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  pause: '<rect x="6" y="4" width="4" height="16" fill="currentColor"/><rect x="14" y="4" width="4" height="16" fill="currentColor"/>',
  clips: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/>',
  trim: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
  audio: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  export: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
  flip: '<path d="M3 7h3l2-3h8l2 3h3v13H3z"/><path d="M9 13a3 3 0 0 1 5.2-2M15 13a3 3 0 0 1-5.2 2"/>',
  swap: '<path d="M8 7l-5 5 5 5"/><path d="M16 7l5 5-5 5"/>',
  gallery: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  camera: '<path d="M3 8h3l2-3h8l2 3h3v11H3z"/><circle cx="12" cy="13" r="4"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  upload: '<path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M5 21h14"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>',
  text: '<path d="M4 6V4h16v2"/><path d="M12 4v16"/><path d="M9 20h6"/>',
  cc: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3"/>',
  look: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/>',
  layer: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
};
export function icon(name, size = 24) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = P[name] || '';
  return s;
}

// Back arrow on the left with the title beside it. Goes one page back along the path taken.
export function header(title, extra) {
  return h('header', { class: 'hdr' },
    h('button', { class: 'back', 'aria-label': 'Back', onclick: goBack }, icon('back', 26)),
    h('h1', {}, title), extra || null);
}
export function goBack() {
  if (history.state && history.state.depth > 0) history.back();
  else location.hash = '#/home';
}

// Hollow teal button, half width, centered.
export const btn = (label, onclick, opts = {}) => h('button', { class: 'btn' + (opts.cls ? ' ' + opts.cls : ''), type: 'button', onclick, disabled: opts.disabled }, opts.icon ? icon(opts.icon, 22) : null, label);
export const btn2 = (label, onclick, opts = {}) => h('button', { class: 'btn2' + (opts.cls ? ' ' + opts.cls : ''), type: 'button', onclick, disabled: opts.disabled }, opts.icon ? icon(opts.icon, 20) : null, label);

export function seg(label, options, value, onchange) {
  const wrap = h('div', { class: 'seg' }, h('span', { class: 'seg-label' }, label));
  const row = h('div', { class: 'seg-row' });
  for (const o of options) {
    const b = h('button', { type: 'button', 'aria-pressed': String(o.value === value), onclick: () => {
      for (const x of row.children) x.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-pressed', 'true'); onchange(o.value);
    } }, h('b', {}, o.label), o.sub ? h('small', {}, o.sub) : null);
    row.append(b);
  }
  wrap.append(row);
  return wrap;
}

export function field(id, label, value, oninput, opts = {}) {
  return h('div', { class: 'field' }, h('label', { for: id }, label),
    h('input', { id, type: opts.type || 'text', value: value ?? '', placeholder: opts.placeholder, oninput: (e) => oninput(e.target.value) }),
    opts.note ? h('span', { class: 'sub' }, opts.note) : null);
}

export function toggle(title, sub, on, onchange, opts = {}) {
  const sw = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(!!on), disabled: opts.disabled, 'aria-label': title,
    onclick: () => { const v = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', String(v)); onchange(v); } }, h('span'));
  return h('div', { class: 'trow' + (opts.disabled ? ' dim' : '') }, h('span', { class: 'trow-text' }, h('b', {}, title), sub ? h('small', {}, sub) : null), sw);
}

// App footer on the app screens.
export function footer(active) {
  const items = [['Home', 'home', '#/home'], ['Projects', 'layer', '#/projects'], ['Videos', 'video', '#/videos'], ['Audio', 'music', '#/audio'], ['Tools', 'tool', '#/tools']];
  return h('nav', { class: 'appbar', 'aria-label': 'App' }, items.map(([n, ic, href]) =>
    h('a', { href, class: n === active ? 'on' : '', 'aria-current': n === active ? 'page' : null }, icon(ic), h('span', {}, n))));
}

// Editor bar inside a project. Phase two tools show as Soon.
export function editorBar(pid, active, handlers = {}) {
  const items = [
    ['Clips', 'clips', () => handlers.clips?.()],
    ['Layout', 'layout', () => handlers.layout?.()],
    ['Text', 'text', null], ['Captions', 'cc', null],
    ['Trim', 'trim', () => go(`#/timeline/${pid}`)],
    ['Look', 'look', null],
    ['Audio', 'audio', () => handlers.audio?.()],
    ['Export', 'export', () => go(`#/export/${pid}`)],
  ];
  return h('nav', { class: 'edbar', 'aria-label': 'Editor tools' }, items.map(([n, ic, fn]) =>
    h('button', { type: 'button', class: (n === active ? 'on' : '') + (fn ? '' : ' soon'), onclick: fn || (() => toast(`${n} is coming in phase two`)) },
      icon(ic), h('span', {}, n), fn ? null : h('em', {}, 'Soon'))));
}

export function go(hash) { location.hash = hash; }

let toastEl;
export function toast(msg, ms = 2600) {
  if (!toastEl) { toastEl = h('div', { class: 'toast', role: 'status' }); document.body.append(toastEl); }
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastEl._t); toastEl._t = setTimeout(() => toastEl.classList.remove('show'), ms);
}

// Bottom sheet over the current screen, back arrow closes it.
export function sheet(title, body, { onclose } = {}) {
  const close = () => { wrap.remove(); onclose?.(); };
  // Ignore a tap on the dimmed backdrop in the first moments, so the tap that opened the sheet can't also close it.
  const opened = performance.now();
  const wrap = h('div', { class: 'sheet-wrap', onclick: (e) => { if (e.target === wrap && performance.now() - opened > 400) close(); } },
    h('section', { class: 'sheet', 'aria-label': title },
      h('div', { class: 'grab', 'aria-hidden': 'true' }),
      h('div', { class: 'sheet-hdr' }, h('button', { class: 'back', 'aria-label': 'Back', onclick: close }, icon('back', 26)), h('h1', {}, title)),
      h('div', { class: 'sheet-body' }, body)));
  document.body.append(wrap);
  return { close, el: wrap };
}

export function thumbEl(media, size = 48) {
  const box = h('span', { class: 'thumb', style: { width: size + 'px', height: size + 'px' } });
  if (media?.thumb) { const img = h('img', { alt: '' }); img.src = URL.createObjectURL(media.thumb); box.append(img); }
  else box.append(icon(media?.kind === 'audio' ? 'music' : media?.kind === 'image' ? 'gallery' : 'video', 22));
  return box;
}

export function fileInput({ accept, capture, multiple = true }, onfiles) {
  const i = h('input', { type: 'file', accept, capture, multiple, style: { display: 'none' }, onchange: () => { onfiles([...i.files]); i.remove(); } });
  document.body.append(i); i.click();
}

export function confirmBox(title, sub, yesLabel, onyes) {
  const s = sheet(title, [h('p', { class: 'sub big' }, sub), btn(yesLabel, () => { s.close(); onyes(); }), btn2('Not now', () => s.close(), { cls: 'center' })]);
}
