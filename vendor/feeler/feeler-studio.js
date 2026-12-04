/*
 * THE FEELER JOURNAL in Journal Color Studio.
 *
 * Adds "The Feeler Journal" to the journal list. Its pages are drawn by the same renderer Product Studio prints
 * (vendor/feeler/feeler-embed.js, built from product-studio/src), so there is one journal generator, not two.
 *
 * Private by design: the journal's words and art are Sydni's and this repository is public. They arrive as the pack
 * (feeler-journal-pack.json), which the maker adds once per device. It is kept only in this browser's IndexedDB
 * (large images included) and can be backed up to a file. Nothing of it is in the repository or the build.
 *
 * Nothing of Journal Color Studio's own journals is touched: choosing Feeler swaps the controls and the preview;
 * choosing any other journal swaps them back.
 */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return e;
  };
  const BASE = (() => { const s = document.currentScript; return s ? s.src.replace(/[^/]*$/, '') : 'vendor/feeler/'; })();

  // ───────────── private storage: IndexedDB (the pack has multi-megabyte images, so not localStorage) ─────────────
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open('dove-jcs-feeler', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const kv = async (mode, fn) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  const kvGet = (k) => kv('readonly', (s) => s.get(k));
  const kvSet = (k, v) => kv('readwrite', (s) => s.put(v, k));
  const kvDel = (k) => kv('readwrite', (s) => s.delete(k));

  // ───────────── state ─────────────
  const DEFAULT_SETTINGS = { interior: '8x10', cover: '8.5x11', entries: 1, interiorGuide: false, colors: 'plum', corners: 'plum' };
  const emptyLook = () => ({ palette: null, colors: {}, lineOpacity: null, corner: { source: 'pack', scale: 1, dx: 0, dy: 0, opacity: 1, top: null, bottom: null, map: {}, paint: { main: null, gold: null } }, cover: { custom: null, map: {}, paint: { cool: null, warm: null } } });
  const S = { active: false, pack: null, settings: { ...DEFAULT_SETTINGS }, look: emptyLook(), variations: [], activeVar: null, myPalettes: [], studioPalettes: [], spread: 0, ready: false, art: { cornerTop: null, cornerBottom: null, cover: null } };
  let FE = null;                                   // the embedded renderer
  let views = [];                                  // the views drawing the current spread
  const fixLook = (l) => { const base = emptyLook(); const o = Object.assign(base, l || {}); o.corner = Object.assign(emptyLook().corner, (l && l.corner) || {}); o.corner.paint = Object.assign({ main: null, gold: null }, o.corner.paint || {}); o.cover = Object.assign({ custom: null, map: {}, paint: { cool: null, warm: null } }, o.cover || {}); o.cover.paint = Object.assign({ cool: null, warm: null }, o.cover.paint || {}); return o; };
  const persist = () => kvSet('studio', { active: S.active, settings: S.settings, look: S.look, variations: S.variations, activeVar: S.activeVar, myPalettes: S.myPalettes }).catch(() => {});

  // ───────────── loading the renderer (only when Feeler is first opened) ─────────────
  let loading = null;
  function loadEmbed() {
    if (FE) return Promise.resolve();
    return (loading ||= new Promise((res, rej) => {
      document.head.append(h('link', { rel: 'stylesheet', href: BASE + 'feeler-embed.css' }));
      document.head.append(h('script', { src: BASE + 'feeler-embed.js', onload: () => { FE = window.FeelerEmbed; res(); }, onerror: () => rej(new Error('The Feeler Journal pages could not load.')) }));
    }));
  }

  // ───────────── the theme the pages are drawn with, from the look ─────────────
  const designed = () => FE.DESIGNED[S.settings.colors === 'original' ? 'original' : 'plum'];
  const roleValue = (key) => S.look.colors[key] || designed()[key];
  function theme() {
    const t = { colors: { ...S.look.colors }, corners: {}, cover: {} };
    if (S.look.lineOpacity != null) t.lineOpacity = S.look.lineOpacity;
    const c = S.look.corner;
    if (c.scale !== 1) t.corners.scale = c.scale;
    if (c.dx) t.corners.dx = c.dx;
    if (c.dy) t.corners.dy = c.dy;
    if (c.opacity < 1) t.corners.opacity = c.opacity;
    if (S.art.cornerTop) t.corners.top = S.art.cornerTop.url;
    if (S.art.cornerBottom) t.corners.bottom = S.art.cornerBottom.url;
    if (S.art.cover) t.cover.image = S.art.cover.url;
    if (!Object.keys(t.corners).length) delete t.corners;
    if (!Object.keys(t.cover).length) delete t.cover;
    return t;
  }
  // "Original wine" corner art is a pack choice; the studio's color mode follows it.
  const cornerBase = (which) => {
    const im = S.pack.images, c = S.look.corner;
    if (c.source === 'custom' && c[which]) return c[which];
    if (c.source === 'original' && im[which === 'top' ? 'cornerTopOriginal' : 'cornerBottomOriginal']) return im[which === 'top' ? 'cornerTopOriginal' : 'cornerBottomOriginal'];
    return im[which === 'top' ? 'cornerTop' : 'cornerBottom'];
  };
  const coverBase = () => S.look.cover.custom || S.pack.images.cover;

  // ───────────── recoloring art with Journal Color Studio's own engine (color-core.js) ─────────────
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('That image could not be read.')); i.src = src; });
  const famCache = new Map();
  async function families(src) {
    if (famCache.has(src)) return famCache.get(src);
    const CC = window.ColorCore, im = await loadImg(src), k = Math.min(1, 420 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data, px = [];
    for (let j = 0; j < d.length; j += 4 * 5) if (d[j + 3] > 200) px.push(CC.rgb2lab(d[j], d[j + 1], d[j + 2]));
    const f = CC.findFamilies(px); famCache.set(src, f); return f;
  }
  async function recolored(src, map) {
    const changed = Object.keys(map).filter((k) => map[k] && map[k].toUpperCase() !== k.toUpperCase());
    if (!changed.length) return null;
    const CC = window.ColorCore, fams = await families(src), im = await loadImg(src);
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0);
    const targets = CC.familyTargets(fams, map);
    if (!Object.keys(targets).length) return null;
    const out = CC.toneTransfer(c, c.width, c.height, CC.familiesPreset(fams), targets, false, { lut: true, noCache: true });
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    return { url: URL.createObjectURL(blob) };
  }
  // The corner art is watercolor, so it is recolored the way the studio recolors its own watercolor washes (the `wash` model in
  // color-core.js): the art is paper plus paint at varying strength; each pixel keeps its paint strength, the paint becomes the
  // new color (pale stays pale, dense paint takes the full color), gold flecks and veins follow their own color, and whites stay.
  async function recoloredPaint(src, paint) {
    const CC = window.ColorCore, im = await loadImg(src), k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.max(1, Math.round(im.naturalWidth * k)), hh = Math.max(1, Math.round(im.naturalHeight * k));
    const targets = {}; if (paint.main) targets.main = paint.main; if (paint.gold) targets.gold = paint.gold;
    const out = CC.toneTransfer(im, w, hh, 'wash', targets, false, { noCache: true });
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    return { url: URL.createObjectURL(blob) };
  }
  // The cover is a two-color paint painting (purple/blue paint and orange/pink paint), so it is recolored with the studio's own two-color
  // watercolor model (`cloud` in color-core.js, as for its violet + peach wash): the cool paint and the warm paint each become their own
  // color, pale stays pale, whites (the lettering) stay.
  // The `cloud` model's cool/warm split puts dark purple partly on the warm side, so a purple band came out muddy. The cover's own split:
  // purple and blue are the cool paint, pink, coral, orange and gold the warm paint, with the change over in the magentas; near-whites stay.
  let coverPresetObj = null;
  function coverPreset() {
    if (coverPresetObj) return coverPresetObj; const ramp01 = window.ColorCore.ramp01;
    return (coverPresetObj = { id: 'feelerCover', pigment: ['violet', 'peach'], comps: ['keep', 'violet', 'peach'], weights: (L, a, b, C, H) => {
      const col = ramp01(C, 2, 6), th = (H - 335 + 360) % 360, warm = th <= 180 ? ramp01(th, 0, 20) : 0;
      return [1 - col, col * (1 - warm), col * warm];
    } });
  }
  async function recoloredCover(src, paint) {
    const CC = window.ColorCore, im = await loadImg(src), k = Math.min(1, 2550 / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.max(1, Math.round(im.naturalWidth * k)), hh = Math.max(1, Math.round(im.naturalHeight * k));
    const targets = {}; if (paint.cool) targets.violet = paint.cool; if (paint.warm) targets.peach = paint.warm;
    const out = CC.toneTransfer(im, w, hh, coverPreset(), targets, false, { noCache: true });
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    return { url: URL.createObjectURL(blob) };
  }
  // Rebuilds the three art images the pages use from the pack (or the maker's own art) and the maker's color picks.
  async function buildArt() {
    S.settings.corners = S.look.corner.source === 'original' ? 'original' : 'plum';   // which supplied corner set the pages use when no art of the maker's overrides it
    for (const k of Object.keys(S.art)) if (S.art[k]) URL.revokeObjectURL(S.art[k].url);
    S.art = { cornerTop: null, cornerBottom: null, cover: null };
    if (!S.pack) return;
    const c = S.look.corner;
    const pair = async (which, key) => {
      const base = cornerBase(which), pt = c.paint || {};
      const r = pt.main || pt.gold ? await recoloredPaint(base, pt) : null;
      if (r) S.art[key] = r;
      else if (c.source === 'custom' && c[which]) S.art[key] = { url: base, plain: true };
    };
    await pair('top', 'cornerTop'); await pair('bottom', 'cornerBottom');
    const cp = S.look.cover.paint || {};
    const r = cp.cool || cp.warm ? await recoloredCover(coverBase(), cp) : null;
    if (r) S.art.cover = r; else if (S.look.cover.custom) S.art.cover = { url: S.look.cover.custom, plain: true };
  }

  // ───────────── drawing ─────────────
  const pages = () => FE.feelerPages(S.settings);
  const spreads = () => { const p = pages(), out = [[p[0]]]; for (let i = 1; i < p.length; i += 2) out.push(p.slice(i, i + 2)); return out; };
  function clearViews() { views.forEach((v) => { try { v.destroy(); } catch (e) { /* gone */ } }); views = []; }
  function drawSpread() {
    const ws = $('#feelerSpread'); if (!ws || !S.pack || !FE) return;
    clearViews(); ws.replaceChildren();
    const all = spreads(); S.spread = Math.max(0, Math.min(S.spread, all.length - 1));
    const sp = all[S.spread], size = (p) => FE.SIZES[p.kind === 'cover' ? S.settings.cover : S.settings.interior];
    const avail = Math.max(280, ($('#feelerWs .fj-stage') || ws).clientWidth - 24), tallest = Math.max(...sp.map((p) => size(p).h)), totalW = sp.reduce((a, p) => a + size(p).w, 0);
    const k = Math.min(avail / (totalW * 96 + 4), Math.max(300, window.innerHeight - 260) / (tallest * 96), 1.2);
    sp.sort((a, b) => a.pdf - b.pdf).forEach((p) => {
      const sz = size(p), outer = h('div', { class: 'fj-scaled-host', style: `width:${sz.w * 96 * k}px;height:${sz.h * 96 * k}px;overflow:hidden;flex:none;box-shadow:0 1px 8px rgba(0,0,0,.25)` });
      const inner = h('div', { style: `width:${sz.w * 96}px;height:${sz.h * 96}px;transform:scale(${k});transform-origin:0 0` });
      outer.append(inner); ws.append(outer);
      const v = FE.createView(inner); views.push(v);
      v.render({ pack: S.pack, settings: S.settings, theme: theme(), pages: [p] });
    });
    $('#feelerSpreadLabel').textContent = sp.length === 1 ? `Page ${sp[0].pdf} of ${pages().length}` : `Pages ${sp[0].pdf}–${sp[1].pdf} of ${pages().length}`;
    $('#feelerPageJump').value = String(S.spread);
    markStrip();
  }

  // ───────────── the page strip along the bottom (the studio's own .page-strip), one small page each ─────────────
  let stripViews = [], stripGen = 0, stripTimer = 0;
  const pageLabel = (p) => (p.kind === 'cover' ? 'Cover' : p.number != null ? `Page ${p.number}` : label(p));
  function drawStrip() {
    const box = $('#feelerStrip'); if (!box || !S.pack || !FE) return;
    const gen = ++stripGen; stripViews.forEach((v) => { try { v.destroy(); } catch (e) { /* gone */ } }); stripViews = []; box.replaceChildren();
    const list = pages(), W = 66, sizeOf = (p) => FE.SIZES[p.kind === 'cover' ? S.settings.cover : S.settings.interior], th = theme();
    const items = list.map((p) => {
      const sz = sizeOf(p), k = W / (sz.w * 96), host = h('div', { style: `width:${W}px;height:${Math.round(sz.h * 96 * k)}px;overflow:hidden;margin-bottom:3px;border-radius:3px;box-shadow:0 2px 8px rgba(0,0,0,.18);background:#fff` });
      const inner = h('div', { style: `width:${sz.w * 96}px;height:${sz.h * 96}px;transform:scale(${k});transform-origin:0 0` }); host.append(inner);
      const btn = h('button', { type: 'button', 'data-pdf': p.pdf, title: `${pageLabel(p)}: ${label(p)}`, onclick: () => { S.spread = spreads().findIndex((sp) => sp.some((x) => x.pdf === p.pdf)); drawSpread(); } }, host, h('span', {}, pageLabel(p)));
      box.append(btn); return { p, inner };
    });
    markStrip();
    // Drawn a few at a time so the screen stays responsive; a newer request cancels this one.
    let i = 0;
    const step = () => { if (gen !== stripGen) return; for (let n = 0; n < 4 && i < items.length; n++, i++) { const v = FE.createView(items[i].inner); stripViews.push(v); v.render({ pack: S.pack, settings: S.settings, theme: th, pages: [items[i].p] }); } if (i < items.length) setTimeout(step, 0); };
    step();
  }
  const redrawStrip = () => { clearTimeout(stripTimer); stripTimer = setTimeout(drawStrip, 350); };
  function markStrip() {
    const box = $('#feelerStrip'); if (!box) return;
    const cur = (spreads()[S.spread] || []).map((p) => String(p.pdf));
    box.querySelectorAll('button').forEach((b) => b.classList.toggle('active', cur.includes(b.dataset.pdf)));
    const first = box.querySelector('button.active'); if (first) { const r = first.getBoundingClientRect(), br = box.getBoundingClientRect(); if (r.left < br.left || r.right > br.right) box.scrollTo({ left: first.offsetLeft - 40, behavior: 'smooth' }); }
  }

  let drawTimer = 0;
  const redraw = (soon) => { clearTimeout(drawTimer); drawTimer = setTimeout(drawSpread, soon ? 30 : 0); };
  async function refresh(rebuildArt = true) {
    if (!S.pack) return;
    if (rebuildArt) { try { await buildArt(); } catch (e) { toast(e.message); } }
    buildPanels(); drawSpread(); redrawStrip(); persist();
  }

  // ───────────── small helpers ─────────────
  const toast = (m) => { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 4200); };
  const download = (name, text, type = 'application/json') => { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const fileText = (f) => f.text();
  const fileDataUrl = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('That file could not be read.')); r.readAsDataURL(f); });
  const sel = (label, value, options, on) => h('label', { class: 'field' }, h('span', {}, label), (() => { const s = h('select', { onchange: (e) => on(e.target.value) }, options.map(([v, t]) => h('option', { value: v, ...(String(v) === String(value) ? { selected: true } : {}) }, t))); return s; })());
  const slider = (label, value, min, max, step, fmt, on) => { const out = h('b', {}, fmt(value)); return h('label', { class: 'slider' }, h('span', {}, label, out), h('input', { type: 'range', min, max, step, value, oninput: (e) => { out.textContent = fmt(Number(e.target.value)); on(Number(e.target.value), false); }, onchange: (e) => on(Number(e.target.value), true) })); };


  // ───────────── palettes: the studio's own list, applied onto Feeler's parts of the page ─────────────
  const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const blend = (a, b, t) => { const x = hex2(a), y = hex2(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lum = (h) => { const c = hex2(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const U = (h) => (h || '').toUpperCase();
  const swatchesOf = (pl) => (pl.swatch || pl.swatches || (pl.fe ? [pl.fe.colors.page, pl.fe.colors.title, pl.fe.colors.ribbon, pl.fe.colors.gold, pl.fe.colors.wash] : ['stone', 'vein', 'highlight', 'plate', 'trim'].map((k) => pl[k]))).filter(Boolean);
  // The Feeler's designed colors, as palettes (shown first, like each journal's "Original palette").
  const designedPalettes = () => [
    { name: 'Feeler', note: 'Deep plum and gold', fe: { colors: { ...FE.DESIGNED.plum } }, designed: 'plum' },
    { name: 'Feeler, first prototype', note: 'Wine and blush', fe: { colors: { ...FE.DESIGNED.original } }, designed: 'original' },
  ];
  // A studio palette (stone / vein / highlight / plate / frame / trim / title / paper / line) → the parts of a Feeler page.
  // `turn` re-arranges which of the palette's dark colors leads (tap the same palette again).
  function paletteToLook(pl, turn = 0) {
    if (pl.fe) return { colors: { ...pl.fe.colors }, lineOpacity: pl.fe.lineOpacity ?? null };
    const paper = U(pl.paper || '#FFFFFF');
    let inks = [pl.frame, pl.stone, pl.plate, pl.title, pl.accent, pl.trim, pl.vein].map(U).filter((c, i, a) => c && a.indexOf(c) === i && contrast(c, paper) >= 4.5);
    if (!inks.length) inks = [lum(paper) > 0.5 ? '#2E1335' : '#FFFFFF'];
    inks.sort((a, b) => contrast(b, paper) - contrast(a, paper));
    const ink = inks[turn % inks.length];
    const ribbon = ink, ribbonText = contrast(ribbon, '#FFFFFF') >= contrast(ribbon, '#1B1717') ? '#FFFFFF' : '#1B1717';
    const tints = [pl.highlight, pl.stone, pl.plate, pl.vein].map(U).filter((c) => c && c !== paper && lum(c) > 0.7 && contrast(c, paper) > 1.04);
    const wash = tints[0] || blend(ink, paper, 0.88);
    const line = pl.line && contrast(U(pl.line), paper) >= 1.25 ? U(pl.line) : blend(ink, paper, 0.45);
    return { colors: { title: ink, heading: ink, ribbon, ribbonText, gold: U(pl.trim || pl.vein || '#DF971D'), prompt: contrast(ink, '#1B1717') < 3 ? blend(ink, '#1B1717', 0.5) : ink, line, wash, thead: ribbon, theadText: ribbonText, rowAlt: wash, page: paper }, lineOpacity: 0.85 };
  }
  async function applyPalette(pl, turn) {
    const again = S.look.palette && S.look.palette.name === pl.name;
    const t = turn ?? (again ? (S.look.palette.turn + 1) : 0);
    const m = paletteToLook(pl, t);
    S.look.colors = m.colors; S.look.lineOpacity = m.lineOpacity; S.look.palette = { name: pl.name, turn: t };
    if (pl.designed) { S.look.cover.paint = { cool: null, warm: null }; S.settings.colors = pl.designed; S.look.colors = {}; S.look.lineOpacity = null; S.look.palette = null; S.look.corner.source = pl.designed === 'original' && S.pack.images.cornerTopOriginal ? 'original' : 'pack'; S.look.corner.map = {}; }
    else if (S.look.recolorCorners !== false && !pl.fe) {
      // The corner watercolor takes the palette's paint color and gold, as the studio's own watercolor journals do (stone -> paint, vein -> gold).
      const paper = U(pl.paper || '#FFFFFF');
      const cands = [pl.stone, pl.plate, pl.frame, pl.vein, pl.trim].map(U).filter((c, i, a) => c && a.indexOf(c) === i && contrast(c, paper) >= 1.6);
      S.look.corner.paint = { main: cands.length ? cands[t % cands.length] : U(pl.stone), gold: U(pl.vein || pl.trim || '#DF971D') };
      S.look.corner.map = {};
    }
    if (!pl.fe && S.look.recolorCover !== false) {
      // The cover's two paints take the palette's pairing for a two-color watercolor (the studio's own: stone -> cool paint, accent or vein -> warm paint).
      S.look.cover.paint = { cool: U(pl.stone), warm: U(pl.accent || pl.vein || pl.trim) }; S.look.cover.map = {};
    }
    if (pl.designed) S.look.cover.paint = { cool: null, warm: null };
    await refresh();
  }
  async function loadStudioPalettes() {
    if (S.studioPalettes.length) return;
    try { const r = await fetch(BASE + '../../palettes/studio-palettes.json'); const d = await r.json(); S.studioPalettes = Array.isArray(d) ? d : []; if (S.pack && S.active) buildPanels(); } catch (e) { /* the designed palettes still work */ }
  }

  // ───────────── panels (JCS's own stage / card / role / slider styling) ─────────────
  const stageBody = (id) => $(`#stage-${id}`);
  function buildPanels() {
    if (!S.pack || !FE) return;
    const content = S.pack.content;
    // 02 · Journal (pack, size, pages)
    stageBody('feeler-journal').replaceChildren(h('div', { class: 'card' },
      h('h2', {}, 'The Feeler Journal ', h('span', {}, 'pack, size and pages')),
      h('p', { class: 'fj-note' }, `${content.BRAND.title.join(' ')} · ${pages().length} pages. Its words and art are kept in this browser only.`),
      sel('Interior page size', S.settings.interior, Object.entries(FE.SIZES).map(([k, v]) => [k, v.label]), (v) => { S.settings.interior = v; refresh(false); }),
      sel('Cover size', S.settings.cover, Object.entries(FE.SIZES).map(([k, v]) => [k, v.label]), (v) => { S.settings.cover = v; refresh(false); }),
      sel('Guided entries', S.settings.entries, FE.ENTRY_OPTIONS.map((n) => [n, n === 1 ? '1 (the prototype)' : `${n} entries`]), (v) => { S.settings.entries = Number(v); S.spread = Math.min(S.spread, spreads().length - 1); refresh(false); }),
      h('label', { class: 'role' }, h('label', {}, h('input', { type: 'checkbox', ...(S.settings.interiorGuide ? { checked: true } : {}), onchange: (e) => { S.settings.interiorGuide = e.target.checked; refresh(false); } }), h('span', {}, 'Include the Interior Guide page', h('small', {}, 'For review only; leave it out of the printed journal'))))),
      h('div', { class: 'card' }, h('h2', {}, 'The pack ', h('span', {}, 'your words and art')),
        h('p', { class: 'fj-note' }, 'Kept privately in this browser, never in the repository or the website. Back it up to a file to move it to another device.'),
        h('div', { class: 'fj-row' },
          h('button', { class: 'btn', onclick: () => download('feeler-journal-pack.json', JSON.stringify(S.pack)) }, 'Back up the pack'),
          h('label', { class: 'btn fj-file' }, 'Replace the pack…', h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: (e) => addPack(e.target.files[0]) })),
          h('button', { class: 'btn', onclick: removePack }, 'Remove it from this device'))));

    // 03 · Color: the studio's palette cards (same markup and list as the other journals), then Fine-tune
    const cur = S.look.palette ? S.look.palette.name : (S.settings.colors === 'original' && !hasLook() ? 'Feeler, first prototype' : (!hasLook() ? 'Feeler' : null));
    const designedList = designedPalettes();
    const all = [...designedList, ...S.myPalettes.map((m) => ({ ...m, mine: true })), ...S.studioPalettes];
    const selected = all.find((pl) => pl.name === cur);
    const card = (pl) => {
      const on = cur === pl.name;
      const turn = on && S.look.palette ? S.look.palette.turn : 0;
      const b = h('button', { class: on ? 'selected' : '', title: pl.name, onclick: () => applyPalette(pl) },
        h('div', { class: 'swatch-row' }, ...swatchesOf(pl).map((c) => h('i', { style: `background:${c}` }))),
        h('span', {}, (pl.mine ? '★ ' : '') + pl.name, on && turn > 0 ? h('small', { class: 'pal-var' }, ` ${turn + 1}`) : null));
      if (pl.mine) b.append(h('button', { class: 'del', type: 'button', title: `Delete ${pl.name}`, onclick: (e) => { e.stopPropagation(); if (confirm(`Delete your palette “${pl.name}”?`)) { S.myPalettes = S.myPalettes.filter((x) => x.name !== pl.name); persist(); buildPanels(); } } }, '×'));
      return b;
    };
    const group = (label, items, note) => items.length ? [h('div', { class: 'pal-group' }, h('span', {}, label), note ? h('small', {}, note) : null), h('div', { class: 'pal-grid' }, ...items.map(card))] : [];
    // "Recommended for this design": the palettes whose main dark color is closest to the Feeler plum.
    const CCm = window.ColorCore, near = (pl) => { try { const d = CCm.hexLab('#2E1335'), cands = [pl.plate, pl.frame, pl.stone].filter(Boolean).map((c) => CCm.hexLab(U(c))); return Math.min(...cands.map((l) => Math.hypot(l[0] - d[0], l[1] - d[1], l[2] - d[2]))); } catch (e) { return 999; } };
    const pool = S.studioPalettes.filter((pl) => pl.group !== 'Color families');
    const rec = [...pool].sort((a, b) => near(a) - near(b)).slice(0, 6), rest = pool.filter((pl) => !rec.includes(pl));
    const detailSwatch = ['page', 'title', 'ribbon', 'gold', 'wash', 'line'].map((k) => roleValue(k));
    const paletteCard = h('div', { class: 'card' }, h('h2', {}, 'Palette ', h('span', {}, cur || 'Your own colors')),
      h('p', { class: 'fj-note' }, 'Pick one palette; every part of the page follows it, and the corner art too. Fine-tune any single color under it.'),
      h('div', { class: 'pal-quick' },
        h('button', { class: 'btn' + (cur === 'Feeler' ? ' active' : ''), onclick: () => applyPalette(designedList[0]) }, h('span', { class: 'swatch-row' }, ...swatchesOf(designedList[0]).map((c) => h('i', { style: `background:${c}` }))), h('span', {}, h('strong', {}, 'Original palette'), h('small', {}, 'Feeler')))),
      h('div', { class: 'pal-detail' }, h('div', {}, h('strong', {}, selected ? selected.name : 'Your own colors'), h('small', {}, S.look.palette ? (S.look.palette.turn ? `Arrangement ${S.look.palette.turn + 1}: tap it again for the next` : 'As designed: tap it again for another arrangement') : (selected ? 'As designed' : 'Edited under Fine-tune')), h('div', { class: 'swatch-row' }, ...detailSwatch.map((c) => h('i', { style: `background:${c}` }))))),
      h('div', { class: 'palettes' },
        ...group('Recommended for this design', [...designedList, ...rec], 'near the Feeler plum'),
        ...group('More palettes', rest),
        ...group('Color families', S.studioPalettes.filter((pl) => pl.group === 'Color families')),
        ...group('Your palettes', S.myPalettes.map((m) => ({ ...m, mine: true })))),
      !S.studioPalettes.length ? h('p', { class: 'fj-note' }, 'Loading the studio palettes…') : null,
      h('div', { class: 'fj-row' }, h('button', { class: 'btn', onclick: () => { const n = (prompt('Name this palette') || '').trim(); if (!n) return; S.myPalettes = S.myPalettes.filter((x) => x.name !== n); S.myPalettes.push({ name: n, fe: { colors: Object.fromEntries(FE.COLOR_ROLES.map((r) => [r.key, roleValue(r.key)])), lineOpacity: S.look.lineOpacity } }); S.look.palette = { name: n, turn: 0 }; persist(); buildPanels(); toast(`Saved the palette “${n}”`); } }, 'Save these colors as a palette'),
        h('label', { class: 'role fj-inline' }, h('label', {}, h('input', { type: 'checkbox', ...(S.look.recolorCorners !== false ? { checked: true } : {}), onchange: (e) => { S.look.recolorCorners = e.target.checked; persist(); } }), h('span', {}, 'The corner art follows the palette'))), h('label', { class: 'role fj-inline' }, h('label', {}, h('input', { type: 'checkbox', ...(S.look.recolorCover !== false ? { checked: true } : {}), onchange: (e) => { S.look.recolorCover = e.target.checked; persist(); } }), h('span', {}, 'The cover follows the palette')))));

    const groups = [];
    FE.COLOR_ROLES.forEach((r) => { let g = groups.find((x) => x.name === r.group); if (!g) groups.push(g = { name: r.group, roles: [] }); g.roles.push(r); });
    const fine = h('div', { class: 'card' }, h('h2', {}, 'Fine-tune ', h('span', {}, 'each part of the page')));
    groups.forEach((g) => {
      fine.append(h('div', { class: 'pal-group' }, g.name));
      g.roles.forEach((r) => {
        const changed = !!S.look.colors[r.key];
        const input = h('input', { type: 'color', value: roleValue(r.key).toLowerCase(), 'aria-label': r.label, oninput: (e) => { S.look.colors[r.key] = e.target.value.toUpperCase(); redraw(true); }, onchange: () => { S.look.palette = S.look.palette ? { ...S.look.palette, edited: true } : null; refresh(false); } });
        fine.append(h('div', { class: 'role' }, h('label', {}, h('span', {}, r.label, h('small', {}, r.hint))), h('span', { class: 'fj-roleact' }, changed ? h('button', { class: 'reset', title: 'Back to the palette color', 'aria-label': `Reset ${r.label}`, onclick: () => { delete S.look.colors[r.key]; refresh(false); } }, '↺') : null, input)));
      });
    });
    fine.append(slider('Writing line strength', S.look.lineOpacity ?? FE.DESIGNED_LINE_OPACITY, 0.1, 1, 0.01, (v) => Math.round(v * 100) + '%', (v, done) => { S.look.lineOpacity = v; if (done) refresh(false); else redraw(true); }));
    stageBody('feeler-color').replaceChildren(paletteCard, fine);

    // 04 · Artwork
    const hasOrig = !!S.pack.images.cornerTopOriginal;
    const c = S.look.corner;
    const artCard = h('div', { class: 'card' }, h('h2', {}, 'Corner artwork ', h('span', {}, 'the watercolor on the interior pages')),
      h('div', { class: 'seg' },
        h('button', { class: c.source === 'pack' ? 'active' : '', onclick: () => { c.source = 'pack'; c.map = {}; refresh(); } }, h('strong', {}, 'Cover purple'), h('small', {}, 'As supplied')),
        hasOrig ? h('button', { class: c.source === 'original' ? 'active' : '', onclick: () => { c.source = 'original'; c.map = {}; refresh(); } }, h('strong', {}, 'Original wine'), h('small', {}, 'First prototype')) : null,
        h('button', { class: c.source === 'custom' ? 'active' : '', onclick: () => $('#feelerCornerFile').click() }, h('strong', {}, 'Your own'), h('small', {}, 'Replace the art…'))),
      h('input', { id: 'feelerCornerFile', type: 'file', accept: 'image/png,image/webp', multiple: true, hidden: true, onchange: (e) => replaceCorners([...e.target.files]) }),
      h('p', { class: 'fj-note' }, 'To use your own corners choose a transparent PNG for the top corner (and, optionally, a second for the bottom). One file is used for both.'),
      slider('Size', c.scale, 0.4, 2, 0.05, (v) => Math.round(v * 100) + '%', (v, done) => { c.scale = v; if (done) refresh(false); else redraw(true); }),
      slider('Move in from the side', c.dx, 0, 2, 0.05, (v) => v.toFixed(2) + ' in', (v, done) => { c.dx = v; if (done) refresh(false); else redraw(true); }),
      slider('Move down from the top and up from the bottom', c.dy, 0, 2, 0.05, (v) => v.toFixed(2) + ' in', (v, done) => { c.dy = v; if (done) refresh(false); else redraw(true); }),
      slider('Strength', c.opacity, 0, 1, 0.01, (v) => Math.round(v * 100) + '%', (v, done) => { c.opacity = v; if (done) refresh(false); else redraw(true); }),
      h('div', { id: 'feelerCornerColors' }));
    const coverCard = h('div', { class: 'card' }, h('h2', {}, 'Cover artwork ', h('span', {}, 'independent of the interior')),
      h('div', { class: 'fj-row' },
        h('label', { class: 'btn fj-file' }, 'Replace the cover…', h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, onchange: (e) => replaceCover(e.target.files[0]) })),
        S.look.cover.custom ? h('button', { class: 'btn', onclick: () => { S.look.cover.custom = null; S.look.cover.map = {}; S.look.cover.paint = { cool: null, warm: null }; refresh(); } }, 'Use the supplied cover') : null),
      h('p', { class: 'fj-note' }, 'The cover fills the cover size, centered and trimmed, never stretched.'),
      h('div', { id: 'feelerCoverColors' }));
    stageBody('feeler-art').replaceChildren(artCard, coverCard);
    paintPickers();
    coverPickers();

    // 05 · Variations
    const nameBox = h('input', { type: 'text', placeholder: 'Name this look, e.g. Sage and gold', maxlength: 60 });
    const list = h('div', { class: 'pal-quick' });
    S.variations.forEach((v) => list.append(h('div', { class: 'role fj-var' + (S.activeVar === v.id ? ' on' : '') },
      h('label', {}, h('span', {}, h('strong', {}, v.name), h('small', {}, S.activeVar === v.id ? 'In use' : new Date(v.saved).toLocaleDateString()))),
      h('span', { class: 'fj-roleact' }, h('button', { class: 'reset', onclick: () => openVariation(v.id) }, 'Open'), h('button', { class: 'reset', onclick: () => { v.look = structuredClone(S.look); v.settings = { colors: S.settings.colors, interior: S.settings.interior, cover: S.settings.cover }; v.saved = Date.now(); S.activeVar = v.id; persist(); buildPanels(); toast(`“${v.name}” updated`); } }, 'Update'), h('button', { class: 'reset', onclick: () => { if (confirm(`Delete “${v.name}”? The journal's content is not affected.`)) { S.variations = S.variations.filter((x) => x.id !== v.id); if (S.activeVar === v.id) S.activeVar = null; persist(); buildPanels(); } } }, 'Delete')))));
    stageBody('feeler-vars').replaceChildren(h('div', { class: 'card' }, h('h2', {}, 'Color variations ', h('span', {}, 'saved looks of this one journal')),
      h('p', { class: 'fj-note' }, 'A variation remembers only the colors, art choices and sizes. The journal\'s words are never copied or changed.'),
      list.children.length ? list : h('p', { class: 'fj-note' }, 'No saved looks yet.'),
      h('div', { class: 'field' }, nameBox),
      h('div', { class: 'fj-row' }, h('button', { class: 'btn primary', onclick: () => saveVariation(nameBox.value) }, 'Save as a new variation'), h('button', { class: 'btn', onclick: () => resetAll('plum') }, 'Back to the original design'))),
      h('div', { class: 'card' }, h('h2', {}, 'Back up your looks'),
        h('div', { class: 'fj-row' }, h('button', { class: 'btn', onclick: backupVariations }, 'Back up variations'),
          h('label', { class: 'btn fj-file' }, 'Restore…', h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: (e) => restoreVariations(e.target.files[0]) })))));

    // 06 · Print
    stageBody('feeler-print').replaceChildren(h('div', { class: 'card' }, h('h2', {}, 'Print ', h('span', {}, 'exactly what the preview shows')),
      h('p', { class: 'fj-note' }, 'These print from the same pages as the preview. In the print window choose Save as PDF, and keep margins at None and background graphics on.'),
      h('div', { class: 'fj-row' }, h('button', { class: 'btn primary', onclick: () => printJournal('interior') }, 'Print the interior'), h('button', { class: 'btn primary', onclick: () => printJournal('cover') }, 'Print the cover'))));
  }
  const hasLook = () => S.look.palette || Object.keys(S.look.colors).length || S.look.lineOpacity != null || S.look.corner.source === 'custom' || S.look.corner.scale !== 1 || S.look.corner.dx || S.look.corner.dy || S.look.corner.opacity < 1 || Object.keys(S.look.corner.map).length || (S.look.corner.paint && (S.look.corner.paint.main || S.look.corner.paint.gold)) || S.look.cover.custom || Object.keys(S.look.cover.map).length || (S.look.cover.paint && (S.look.cover.paint.cool || S.look.cover.paint.warm));

  // The corner watercolor's paint color and its gold, each with a picker (the studio's own "paint" and "gold" colors for watercolor art).
  async function paintPickers() {
    const box = $('#feelerCornerColors'); if (!box) return;
    const c = S.look.corner, pt = c.paint || (c.paint = { main: null, gold: null });
    let dom = '#7A2F8C'; try { const f = await families(cornerBase('top')); const col = f.filter((x) => Math.hypot(x.lab[1], x.lab[2]) > 18)[0] || f[0]; if (col) dom = col.hex; } catch (e) { /* default shown */ }
    const row = (key, label, hint, shown) => h('div', { class: 'role' }, h('label', {}, h('span', {}, label, h('small', {}, hint))), h('span', { class: 'fj-roleact' }, pt[key] ? h('button', { class: 'reset', title: 'Back to the art\'s own color', 'aria-label': `Reset ${label}`, onclick: () => { pt[key] = null; refresh(); } }, '↺') : null,
      h('input', { type: 'color', value: (pt[key] || shown).toLowerCase(), 'aria-label': label, onchange: (e) => { pt[key] = e.target.value.toUpperCase(); refresh(); } })));
    box.replaceChildren(h('div', { class: 'pal-group' }, 'Recolor the corner art'), h('p', { class: 'fj-note' }, 'The watercolor is repainted: its paint becomes the color you pick (pale washes stay pale, dense paint takes the full color), not a tint over the old art.'), row('main', 'Paint color', 'The watercolor paint', dom), row('gold', 'Gold flecks and veins', 'The fine gold in the art', '#DF971D'));
  }
  async function coverPickers() {
    const box = $('#feelerCoverColors'); if (!box) return;
    const cv = S.look.cover, pt = cv.paint || (cv.paint = { cool: null, warm: null });
    let cool = '#5B2A86', warm = '#F28A1E'; try { const f = await families(coverBase()); const chroma = (x) => Math.hypot(x.lab[1], x.lab[2]); const c = f.filter((x) => chroma(x) > 20); cool = (c.find((x) => x.lab[2] < 5) || {}).hex || cool; warm = (c.find((x) => x.lab[1] > 15 && x.lab[2] > 15) || {}).hex || warm; } catch (e) { /* defaults shown */ }
    const row = (key, label, hint, shown) => h('div', { class: 'role' }, h('label', {}, h('span', {}, label, h('small', {}, hint))), h('span', { class: 'fj-roleact' }, pt[key] ? h('button', { class: 'reset', title: 'Back to the cover\'s own color', 'aria-label': `Reset ${label}`, onclick: () => { pt[key] = null; refresh(); } }, '↺') : null,
      h('input', { type: 'color', value: (pt[key] || shown).toLowerCase(), 'aria-label': label, onchange: (e) => { pt[key] = e.target.value.toUpperCase(); refresh(); } })));
    box.replaceChildren(h('div', { class: 'pal-group' }, 'Recolor the cover'), h('p', { class: 'fj-note' }, 'The cover\'s paint is repainted in two colors: the cool paint (purple and blue) and the warm paint (orange and pink). The lettering stays white.'), row('cool', 'Cool paint', 'Purple and blue areas', cool), row('warm', 'Warm paint', 'Orange and pink areas', warm));
  }
  // The art's own main colors, each with a picker (the same way Print Prep recolors a journal).
  async function colorPickers(sel, src, map, title, done) {
    const box = $(sel); if (!box) return;
    box.replaceChildren(h('div', { class: 'pal-group' }, title), h('p', { class: 'fj-note' }, 'Finding its colors…'));
    // A corner has two arts (top and bottom) with colors of their own: every color of both is listed, and a pick applies to whichever art has it.
    let fams = []; try { for (const one of [].concat(src)) for (const f of await families(one)) if (!fams.some((g) => g.hex === f.hex)) fams.push(f); fams.sort((a, b) => b.share - a.share); } catch (e) { box.replaceChildren(); return; }
    if (!$(sel)) return;
    const wrap = h('div', {}, h('div', { class: 'pal-group' }, title, Object.keys(map).length ? h('button', { class: 'reset', style: 'margin-left:auto', onclick: () => { Object.keys(map).forEach((k) => delete map[k]); done(); } }, '↺ all') : null));
    fams.forEach((f) => {
      const to = (map[f.hex] || f.hex).toLowerCase();
      wrap.append(h('div', { class: 'role' }, h('label', {}, h('i', { class: 'fj-chip', style: `background:${f.hex}` }), h('span', {}, f.hex, h('small', {}, `${f.share >= 0.01 ? Math.round(f.share * 100) : '<1'}% of the art`))),
        h('input', { type: 'color', value: to, 'aria-label': `New color for ${f.hex}`, onchange: (e) => { map[f.hex] = e.target.value.toUpperCase(); done(); } })));
    });
    box.replaceChildren(wrap);
  }

  // ───────────── actions ─────────────
  async function replaceCorners(files) {
    if (!files.length) return;
    try {
      const a = await fileDataUrl(files[0]), b = files[1] ? await fileDataUrl(files[1]) : null;
      S.look.corner.source = 'custom'; S.look.corner.top = a; S.look.corner.bottom = b || a; S.look.corner.map = {}; S.look.corner.paint = { main: null, gold: null };   // your own art starts as you supplied it
      await refresh(); toast('Your corner art is in place');
    } catch (e) { toast(e.message); }
  }
  async function replaceCover(f) {
    if (!f) return;
    try { S.look.cover.custom = await fileDataUrl(f); S.look.cover.map = {}; S.look.cover.paint = { cool: null, warm: null }; await refresh(); toast('Your cover art is in place'); } catch (e) { toast(e.message); }
  }
  async function resetAll(colors) {
    S.look = emptyLook(); S.settings.colors = colors; S.look.corner.source = colors === 'original' && S.pack.images.cornerTopOriginal ? 'original' : 'pack'; S.activeVar = null;
    await refresh(); toast(colors === 'original' ? 'The first prototype\'s colors' : 'Back to the original design');
  }
  async function saveVariation(name) {
    name = (name || '').trim() || `Look ${S.variations.length + 1}`;
    const v = { id: 'v' + Date.now().toString(36), name, saved: Date.now(), look: structuredClone(S.look), settings: { colors: S.settings.colors, interior: S.settings.interior, cover: S.settings.cover } };
    S.variations.push(v); S.activeVar = v.id; await persist(); buildPanels(); toast(`Saved “${name}”`);
  }
  async function openVariation(id) {
    const v = S.variations.find((x) => x.id === id); if (!v) return;
    S.look = fixLook(structuredClone(v.look)); Object.assign(S.settings, v.settings || {}); S.activeVar = id; await refresh(); toast(`Opened “${v.name}”`);
  }
  function backupVariations() { download('feeler-journal-looks.json', JSON.stringify({ kind: 'feeler-journal-looks', version: 1, saved: new Date().toISOString(), variations: S.variations, current: { look: S.look, settings: S.settings } })); }
  async function restoreVariations(f) {
    if (!f) return;
    try {
      const d = JSON.parse(await fileText(f));
      if (d.kind !== 'feeler-journal-looks' || !Array.isArray(d.variations)) throw new Error('That file is not a Feeler Journal looks backup.');
      const have = new Set(S.variations.map((v) => v.id)); let n = 0;
      d.variations.forEach((v) => { if (v && v.id && v.look && !have.has(v.id)) { S.variations.push(v); n++; } });
      // The look that was open (and perhaps never saved) when the backup was made comes back too, as a variation of its own.
      const cur = d.current && d.current.look;
      if (cur && JSON.stringify(cur) !== JSON.stringify(emptyLook()) && !S.variations.some((v) => JSON.stringify(v.look) === JSON.stringify(cur))) {
        const settings = d.current.settings ? { colors: d.current.settings.colors, interior: d.current.settings.interior, cover: d.current.settings.cover } : undefined;
        S.variations.push({ id: 'v' + Date.now().toString(36) + 'r', name: 'Restored: the look that was open', saved: Date.now(), look: structuredClone(cur), settings }); n++;
      }
      await persist(); buildPanels(); toast(`${n} look${n === 1 ? '' : 's'} restored`);
    } catch (e) { toast(e.message || 'That file could not be read.'); }
  }
  async function addPack(f) {
    if (!f) return;
    try {
      await loadEmbed();
      const pack = FE.parsePack(await fileText(f));
      await kvSet('pack', pack); S.pack = pack; S.spread = 0; famCache.clear();
      await buildArt(); showWorkspace(); persist(); toast('The Feeler Journal is ready');
    } catch (e) { toast(e.message || 'That file could not be read.'); }
  }
  async function removePack() {
    if (!confirm('Remove the Feeler Journal pack from this device? Keep a backup file first: its words and art are only stored here. Your saved looks stay.')) return;
    await kvDel('pack'); S.pack = null; clearViews(); showWorkspace(); toast('The pack was removed from this device');
  }

  // ───────────── printing: the same pages, one per sheet ─────────────
  async function printJournal(which) {
    if (!S.pack) return;
    await buildArt();
    const all = pages(), list = which === 'cover' ? all.filter((p) => p.kind === 'cover') : all.filter((p) => p.kind !== 'cover');
    const size = FE.SIZES[which === 'cover' ? S.settings.cover : S.settings.interior];
    const root = h('div', { class: 'fj-print-root', id: 'feelerPrintRoot' }), style = h('style', { id: 'feelerPrintStyle' }, `@page { size: ${size.w}in ${size.h}in; margin: 0; } @media print { html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; } }`);
    document.body.append(root, style);
    const view = FE.createView(root); view.render({ pack: S.pack, settings: S.settings, theme: theme(), pages: list });
    document.body.classList.add('fj-printing');
    const done = () => { document.body.classList.remove('fj-printing'); try { view.destroy(); } catch (e) { /* gone */ } root.remove(); style.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; await Promise.all([...root.querySelectorAll('img')].map((i) => (i.complete ? 1 : i.decode().catch(() => 0)))); } catch (e) { /* print anyway */ }
    window.print();
  }
  window.FeelerStudioPrint = printJournal;

  // ───────────── the workspace and mode switching ─────────────
  function showWorkspace() {
    const ws = $('#feelerWs'); if (!ws) return;
    const stage = $('.fj-stage', ws); stage.replaceChildren();
    if (!S.pack) {
      stage.append(h('div', { class: 'empty fj-empty' }, h('h3', {}, 'Add The Feeler Journal'),
        h('p', {}, 'Choose your pack file (feeler-journal-pack.json). It holds the journal\'s words and art, and stays in this browser only: it is never uploaded or put in the website.'),
        h('label', { class: 'btn primary fj-file' }, 'Choose the pack file', h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: (e) => addPack(e.target.files[0]) }))));
      stageBody('feeler-journal').replaceChildren(h('div', { class: 'card' }, h('h2', {}, 'The Feeler Journal'), h('p', { class: 'fj-note' }, 'Add your pack to begin. Sizes, colors, artwork and variations appear once it is in.')));
      ['feeler-color', 'feeler-art', 'feeler-vars', 'feeler-print'].forEach((id) => stageBody(id).replaceChildren(h('p', { class: 'fj-note' }, 'Add the pack first.')));
      $('#feelerBar').hidden = true; const sb = $('#feelerStrip'); if (sb) sb.replaceChildren();
      return;
    }
    $('#feelerBar').hidden = false;
    stage.append(h('div', { id: 'feelerSpread', class: 'fj-spread-row' }));
    const jump = $('#feelerPageJump'); jump.replaceChildren();
    spreads().forEach((sp, i) => jump.append(h('option', { value: i }, sp.length === 1 ? `Page ${sp[0].pdf}: ${label(sp[0])}` : `Pages ${sp[0].pdf}–${sp[1].pdf}: ${label(sp[0])}`)));
    buildPanels(); drawSpread(); drawStrip();
  }
  const label = (p) => ({ cover: 'Cover', blank: 'Blank', title: 'Title page', interiorGuide: 'Interior Guide', foundations: 'Foundations', teaching: 'Teaching', howToUse: 'How to use', guidelines: 'Guidelines', divider: 'Divider', sampleStory: 'Sample', sampleContinued: 'Sample', entryReview: 'Entry review', whereIAmNow: 'Where I am now', tracker: 'Tracker', seasonSummary: 'Season summary', entry: 'Guided entry', patterns: 'Patterns', template: 'Template' }[p.kind] || p.kind);

  // Leaving Feeler: if one of its steps was the open one, the studio's own first step opens instead (as it would on a fresh visit).
  function leaveFeelerStage() {
    const o = $('aside .stage.fj-stage-sec.open'), j = $('aside .stage[data-stage="journal"]'); if (!o || !j) return;
    o.classList.remove('open'); o.querySelector('.stage-toggle').setAttribute('aria-expanded', 'false');
    j.classList.add('open'); j.querySelector('.stage-toggle').setAttribute('aria-expanded', 'true');
    try { localStorage.setItem('jcs.openStage', 'journal'); } catch (e) { /* ignore */ }
  }
  async function activate(on, remember = true) {
    S.active = on; document.body.classList.toggle('feeler-mode', on);
    if (!on) { clearViews(); leaveFeelerStage(); if (remember) persist(); return; }
    try { await loadEmbed(); } catch (e) { toast(e.message); }
    loadStudioPalettes();
    if (S.pack) { try { await buildArt(); } catch (e) { toast(e.message); } }
    showWorkspace(); if (remember) persist();
    // Open the Journal stage with the others hidden.
    const first = $('aside .stage[data-stage="feeler-journal"]'); if (first && !$('aside .stage.open')) first.querySelector('.stage-toggle').click();
  }

  function mount() {
    const journal = $('#journal'); if (!journal || $('#feelerWs')) return;
    journal.append(h('option', { value: 'feeler' }, 'The Feeler Journal'));
    // While Feeler is open the select reports "feeler" and ignores the studio's own re-syncs (which would put the old journal back).
    const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    Object.defineProperty(journal, 'value', { get() { return S.active ? 'feeler' : proto.get.call(this); }, set(v) { if (!S.active) proto.set.call(this, v); } });
    journal.addEventListener('change', () => { const v = proto.get.call(journal); if (v === 'feeler') activate(true); else if (S.active) activate(false); });
    // Choosing Feeler must not reach the studio's own handler (it only knows its own journals).
    journal.addEventListener('change', (e) => { if (proto.get.call(journal) === 'feeler') e.stopImmediatePropagation(); }, { capture: false });
    // Stages (the studio's own accordion picks these up).
    const names = [['feeler-journal', '02', 'Feeler', 'Pack, size and pages'], ['feeler-color', '03', 'Color', 'Every color on its own'], ['feeler-art', '04', 'Artwork', 'Corners and cover'], ['feeler-vars', '05', 'Variations', 'Save looks, reset'], ['feeler-print', '06', 'Print', 'PDF of what you see']];
    const anchor = $('aside .stage[data-stage="journal"]');
    let after = anchor;
    names.forEach(([id, num, name, sub]) => {
      const sec = h('section', { class: 'stage fj-stage-sec', 'data-stage': id },
        h('button', { class: 'stage-toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': `stage-${id}` }, h('span', { class: 'stage-num' }, num), h('span', { class: 'stage-title' }, h('span', { class: 'stage-name' }, name), h('span', { class: 'stage-sub' }, sub)), h('span', { class: 'stage-chev', 'aria-hidden': 'true' })),
        h('div', { class: 'stage-body', id: `stage-${id}` }));
      after.after(sec); after = sec;
    });
    // The workspace (the studio's own canvas stays where it is, hidden in Feeler mode).
    const ws = $('.workspace');
    ws.append(h('div', { id: 'feelerWs', class: 'fj-ws' },
      h('div', { class: 'workbar', id: 'feelerBar', hidden: true }, h('div', {}, h('strong', { id: 'feelerSpreadLabel' }, 'The Feeler Journal')),
        h('div', { class: 'fj-nav' }, h('button', { class: 'btn', 'aria-label': 'Previous pages', onclick: () => { S.spread--; drawSpread(); } }, '‹'), h('select', { id: 'feelerPageJump', 'aria-label': 'Go to', onchange: (e) => { S.spread = Number(e.target.value); drawSpread(); } }), h('button', { class: 'btn', 'aria-label': 'Next pages', onclick: () => { S.spread++; drawSpread(); } }, '›'))),
      h('div', { class: 'fj-stage' }),
      h('div', { class: 'page-strip', id: 'feelerStrip', 'aria-label': 'Pages' })));
    window.addEventListener('resize', () => { if (S.active && S.pack) redraw(true); });
    // Restore: the pack, the look and whether Feeler was open.
    Promise.all([kvGet('pack'), kvGet('studio')]).then(([pack, st]) => {
      if (pack) S.pack = pack;
      if (st) { Object.assign(S.settings, st.settings || {}); if (st.look) S.look = fixLook(st.look); S.variations = st.variations || []; S.activeVar = st.activeVar || null; S.myPalettes = st.myPalettes || []; }
      S.ready = true;
      if (st && st.active) { journal.value = 'feeler'; proto.set.call(journal, 'feeler'); activate(true, false); } else leaveFeelerStage();
    }).catch(() => { S.ready = true; });
  }
  window.FeelerStudio = { state: S, theme: () => theme(), activate, addPack, printJournal, spreads: () => (FE && S.pack ? spreads() : []) };
  // This script sits after the studio's markup and before its own script, so Feeler's listener is registered first.
  mount();
})();
