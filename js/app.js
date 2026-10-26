/* Swatchbench UI. Depends on Color, Theory, Moods, ImageTools and Library globals. */
(function () {
  'use strict';
  const { normalizeHex, hexToRgb, hexToHsl, hexToOklch, oklchToHex, hslToHex, describe, contrast, wcagLevel, bestText, simulateCvd, mod } = Color;
  const { SCHEMES, MODELS, buildScheme, wheelAngle, rybToHue, harmony, harmonyLabel, proportions, pad, uiPalette, onColor } = Theory;

  // ---------- State & storage ----------
  const store = {
    get(key, fallback) { try { const v = localStorage.getItem('swatchbench:' + key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem('swatchbench:' + key, JSON.stringify(value)); } catch { /* storage unavailable: keep in memory only */ } },
  };

  const state = {
    base: store.get('base', '#2F6FB0'),
    model: store.get('model', 'ryb'),
    vary: store.get('vary', true),
    sort: 'classic',
    focusScheme: 'complementary',
    mood: 'calm',
    seed: 1,
    anchor: false,
    preview: { colors: ['#2F6FB0', '#E59A3A', '#7FA7D6'], theme: 'light', cvd: 'none', overrides: {} },
    saved: store.get('saved', []),
    theoryFilter: 'All',
    image: null,
  };

  // ---------- Helpers ----------
  const $ = sel => document.querySelector(sel);
  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'style' && typeof v === 'object') Object.entries(v).forEach(([p, val]) => (p.startsWith('--') ? n.style.setProperty(p, val) : (n.style[p] = val)));
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'html') n.innerHTML = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(k => k != null && n.append(k.nodeType ? k : document.createTextNode(k)));
    return n;
  }

  let toastTimer;
  function toast(msg, hex, action) {
    const t = $('#toast');
    t.replaceChildren(...(hex ? [el('i', { style: { background: hex } })] : []), msg,
      ...(action ? [el('button', { onclick: () => { t.classList.remove('show'); action.run(); } }, action.label)] : []));
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), action ? 4500 : 1800);
  }

  // ---------- Undo ----------
  // Each undoable action records a closure that restores what it changed. Ctrl/Cmd+Z pops it.
  const undoStack = [];
  function pushUndo(label, restore) {
    undoStack.push({ label, restore });
    if (undoStack.length > 60) undoStack.shift();
  }
  function undo() {
    const step = undoStack.pop();
    if (!step) { toast('Nothing to undo'); return; }
    step.restore();
    toast('Undid ' + step.label);
  }
  const UNDO_ACTION = { label: 'Undo', run: undo };
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
    const t = e.target;
    if (t.matches && t.matches('input[type="text"], input[type="search"], input:not([type]), textarea')) return; // let fields undo their own typing
    e.preventDefault();
    undo();
  });
  async function copy(text, hex) {
    try { await navigator.clipboard.writeText(text); toast('Copied ' + (text.length > 24 ? 'to clipboard' : text), hex); }
    catch { toast('Copy blocked by the browser — select the text and copy it manually'); }
  }

  // ---------- Tabs ----------
  const TABS = ['harmony', 'mood', 'image', 'preview', 'saved', 'theory'];
  // Shareable links: #preview/2F6FB0-E59A3A-7FA7D6 opens that palette in Preview.
  const paletteHash = colors => 'preview/' + colors.map(c => c.slice(1)).join('-');
  function parsePaletteHash(hash) {
    const m = /^preview\/([0-9a-f-]+)$/i.exec(hash);
    if (!m) return null;
    const cols = m[1].split('-').map(h => normalizeHex(h)).filter(Boolean).slice(0, 6);
    return cols.length >= 2 ? cols : null;
  }
  function shareLink(colors) {
    return location.href.split('#')[0] + '#' + paletteHash(colors);
  }
  function showTab(name) {
    if (!TABS.includes(name)) name = 'harmony';
    document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    TABS.forEach(t => { $('#tab-' + t).hidden = t !== name; });
    const hash = name === 'preview' ? paletteHash(state.preview.colors) : name;
    if (location.hash.slice(1) !== hash) history.replaceState(null, '', '#' + hash);
    if (name === 'mood') renderMood({ keep: true });
    if (name === 'preview') renderPreview();
    if (name === 'saved') renderSaved();
    if (name === 'theory') renderTheory();
  }
  document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // ---------- Ground ----------
  // Interface tokens derived from any custom ground: panels a step lighter (or darker on
  // very light grounds) in the same hue, ink chosen for contrast.
  const GROUND_VARS = ['--ground', '--panel', '--panel-2', '--rule', '--ink', '--ink-2', '--ink-3', '--focus'];
  function customGroundVars(hex) {
    const { L, C, H } = hexToOklch(hex);
    const dark = L < 0.6, c = Math.min(C, 0.06);
    const step = d => oklchToHex(Math.min(0.995, Math.max(0.08, L + d)), c, H);
    const toward = dark ? 1 : L > 0.9 ? -1 : 1;
    const surfaces = [hex, step(0.05 * toward), step(0.025 * toward)];
    // Ink levels must clear their contrast target on every surface (ink 7, ink-2 6, ink-3 4.5);
    // on mid-tone grounds that can force all three to near-black or near-white.
    const ink = (start, target) => Theory.nudgeToPass(start, c2 => surfaces.every(s => contrast(c2, s) >= target)) || bestText(hex, ['#000000', '#FFFFFF']);
    const inks = dark ? [ink('#EDEDEC', 7), ink('#C4C4C2', 6), ink('#A5A5A3', 4.5)] : [ink('#18181A', 7), ink('#3E3E41', 6), ink('#5B5B5E', 4.5)];
    return {
      '--ground': hex, '--panel': surfaces[1], '--panel-2': surfaces[2], '--rule': step(dark ? 0.12 : -0.16),
      '--ink': inks[0], '--ink-2': inks[1], '--ink-3': inks[2], '--focus': inks[0],
    };
  }
  function setGround(g, customHex) {
    const root = document.documentElement;
    root.dataset.ground = g;
    GROUND_VARS.forEach(v => root.style.removeProperty(v));
    if (g === 'custom') {
      customHex = normalizeHex(customHex || store.get('groundCustom', '#F3EAD8'));
      Object.entries(customGroundVars(customHex)).forEach(([k, v]) => root.style.setProperty(k, v));
      root.style.setProperty('--custom-swatch', customHex);
      $('#groundInput').value = customHex.toLowerCase();
      store.set('groundCustom', customHex);
    }
    document.querySelectorAll('.ground [data-ground]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ground === g)));
    store.set('ground', g);
    drawWheel();
  }
  document.querySelectorAll('.ground button').forEach(b => b.addEventListener('click', () => setGround(b.dataset.ground)));
  $('#groundInput').addEventListener('input', e => setGround('custom', e.target.value));
  $('#groundInput').addEventListener('click', () => { if (document.documentElement.dataset.ground !== 'custom') setGround('custom'); });
  if (store.get('groundCustom', null)) document.documentElement.style.setProperty('--custom-swatch', store.get('groundCustom'));

  // ---------- Shared palette card ----------
  const ICON = {
    copy: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M3 10.5V3.5A1 1 0 0 1 4 2.5h6.5"/></svg>',
    edit: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 2.5l3 3L6 13H3v-3z"/></svg>',
    lock: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>',
    unlock: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 4.9-.7"/></svg>',
  };

  // One color in a palette strip. Clicking the color copies it; the tools edit or lock it.
  function chip(pal, i, { lockable, onEdit }) {
    const hex = pal.colors[i], ink = bestText(hex), locked = pal.locked[i];
    const tools = el('div', { class: 'chip-tools' },
      el('button', { class: 'chip-tool', title: 'Copy ' + hex, 'aria-label': 'Copy ' + hex, html: ICON.copy, onclick: e => { e.stopPropagation(); copy(hex, hex); } }),
      el('label', { class: 'chip-tool', title: 'Change this color', html: ICON.edit, onclick: e => e.stopPropagation() },
        el('input', { type: 'color', value: hex.toLowerCase(), 'aria-label': 'Change ' + hex,
          onchange: e => onEdit(i, normalizeHex(e.target.value)) })),
      lockable ? el('button', {
        class: 'chip-tool', 'aria-pressed': String(locked), title: locked ? 'Unlock: reroll may replace it' : 'Lock: keep this color when rerolling',
        'aria-label': (locked ? 'Unlock ' : 'Lock ') + hex, html: locked ? ICON.lock : ICON.unlock,
        onclick: e => { e.stopPropagation(); pal.locked[i] = !pal.locked[i]; onEdit(i, pal.colors[i]); },
      }) : null,
    );
    return el('div', {
      class: 'chip' + (locked ? ' locked' : ''), style: { background: hex, color: ink, '--chip-bg': hex }, tabindex: '0', role: 'button',
      title: `${hex} · ${describe(hex)} — click to copy`, 'aria-label': `${describe(hex)} ${hex}${locked ? ', locked' : ''}. Press Enter to copy`,
      onclick: () => copy(hex, hex), onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) copy(hex, hex); },
    }, tools, locked ? el('span', { class: 'chip-lock', html: ICON.lock }) : null, el('span', { class: 'chip-hex' }, hex));
  }

  function padBars(colors) {
    const p = pad(colors);
    const row = (label, v) => [
      el('span', {}, label),
      el('span', { class: 'track', title: v > 0 ? 'Above average' : 'Below average' },
        el('i', { style: v >= 0 ? { left: '50%', width: (v * 50) + '%' } : { left: (50 + v * 50) + '%', width: (-v * 50) + '%' } })),
    ];
    return el('div', { class: 'pad', title: 'Estimated from brightness and saturation (Valdez & Mehrabian, 1994)' },
      row('Pleasure', p.pleasure), row('Arousal', p.arousal), row('Dominance', p.dominance));
  }

  function propBar(colors) {
    const p = proportions(colors);
    return [
      el('div', { class: 'prop', title: 'Suggested areas, after Itten\'s contrast of extension' },
        colors.map((c, i) => el('i', { style: { background: c, width: (p[i] * 100) + '%' } }))),
      el('div', { class: 'prop-label' }, 'Suggested area: ' + p.map(v => Math.round(v * 100) + '%').join(' · ')),
    ];
  }

  const newPal = colors => ({ colors: [...colors], locked: colors.map(() => false), edited: false });

  // A palette card that owns a mutable `pal` ({ colors, locked }). Edits re-render it in place.
  // onReroll(pal) returns new colors for the unlocked slots; onChange(pal) runs after any edit.
  // `title` may be a string or a node (Saved uses an editable name); `meta` is an optional node
  // shown under the header.
  function paletteCard({ title, blurb, colors, pal, showProps = false, showPad = false, extraActions = [], name, onReroll, onChange, meta }) {
    pal = pal || newPal(colors);
    const card = el('article', { class: 'card' });
    const lockable = !!onReroll;
    const snapshot = () => ({ colors: [...pal.colors], locked: [...pal.locked], edited: pal.edited });
    const restorer = snap => () => { Object.assign(pal, { colors: [...snap.colors], locked: [...snap.locked], edited: snap.edited }); render(); if (onChange) onChange(pal); };
    const label = () => (typeof title === 'string' ? title : name || 'palette');
    const render = () => {
      const cols = pal.colors, ch = harmony(cols);
      const nLocked = pal.locked.filter(Boolean).length;
      card.replaceChildren(
        el('div', { class: 'card-head' },
          typeof title === 'string' ? el('h3', { class: 'card-title' }, title) : title,
          el('span', { class: 'score', title: 'Average Ou & Luo (2006) harmony score across all pairs. Above 0 tends to read as harmonious.' },
            el('b', {}, harmonyLabel(ch)), ' ', (ch >= 0 ? '+' : '') + ch.toFixed(2))),
        ...(meta ? [meta] : []),
        ...(blurb ? [el('p', { class: 'card-blurb' }, pal.edited ? blurb + ' (edited)' : blurb)] : []),
        el('div', { class: 'strip' }, cols.map((_, i) => chip(pal, i, {
          lockable,
          onEdit: (k, hex) => {
            if (hex !== pal.colors[k]) {
              pushUndo('color change in ' + label(), restorer(snapshot()));
              pal.colors[k] = hex; pal.edited = true;
            }
            render(); if (onChange) onChange(pal);
          },
        }))),
        el('div', { class: 'hexes' }, cols.map(c => el('span', {}, c))),
        ...(showProps ? propBar(cols) : []),
        ...(showPad ? [padBars(cols)] : []),
        el('div', { class: 'actions' },
          el('button', { class: 'btn tiny', onclick: () => openPreview(pal.colors) }, 'Preview on a site'),
          el('button', { class: 'btn tiny ghost', onclick: () => savePalette(pal.colors, name || label()) }, 'Save'),
          el('button', { class: 'btn tiny ghost', onclick: () => openExport(pal.colors, name || label()) }, 'Export'),
          el('button', { class: 'btn tiny ghost', title: 'Tint and shade scales (50–950) for each color', onclick: () => openScales(pal.colors) }, 'Shades'),
          lockable ? el('button', {
            class: 'btn tiny ghost', title: nLocked ? `Keeps the ${nLocked} locked color${nLocked > 1 ? 's' : ''}` : 'Lock colors you like first to keep them',
            disabled: nLocked === cols.length,
            onclick: () => {
              pushUndo('reroll of ' + label(), restorer(snapshot()));
              pal.colors = onReroll(pal); render(); if (onChange) onChange(pal);
            },
          }, nLocked ? 'Reroll unlocked' : 'Reroll') : null,
          ...extraActions.map(a => (typeof a === 'function' ? a(pal) : a))),
      );
    };
    render();
    return card;
  }

  // ---------- Harmony tab ----------
  function setBase(hex, { from } = {}) {
    hex = normalizeHex(hex);
    if (!hex) return;
    state.base = hex;
    store.set('base', hex);
    $('#baseChip').style.background = hex;
    $('#baseChip').style.color = bestText(hex);
    $('#baseName').textContent = describe(hex);
    if (from !== 'input') $('#baseInput').value = hex.toLowerCase();
    if (from !== 'hex') $('#baseHex').value = hex;
    $('#headBase').textContent = describe(hex);
    $('#anchorChip').style.background = hex;
    const { r, g, b } = hexToRgb(hex), hsl = hexToHsl(hex), ok = hexToOklch(hex);
    const pct = v => Math.round(v * 100) + '%';
    $('#baseReadout').replaceChildren(
      el('dt', {}, 'RGB'), el('dd', {}, [r, g, b].map(v => Math.round(v * 255)).join(', ')),
      el('dt', {}, 'HSL'), el('dd', {}, `${Math.round(hsl.h)}°, ${pct(hsl.s)}, ${pct(hsl.l)}`),
      el('dt', {}, 'OKLCH'), el('dd', {}, `${(ok.L * 100).toFixed(1)}% ${ok.C.toFixed(3)} ${Math.round(ok.H)}°`),
      el('dt', {}, 'On white'), el('dd', {}, `${contrast(hex, '#FFFFFF').toFixed(2)}:1 · on black ${contrast(hex, '#000000').toFixed(2)}:1`),
    );
    renderSchemes();
    drawWheel();
    if (!$('#tab-mood').hidden && state.anchor) renderMood();
  }

  $('#baseInput').addEventListener('input', e => setBase(e.target.value, { from: 'input' }));
  $('#baseHex').addEventListener('input', e => { if (normalizeHex(e.target.value)) setBase(e.target.value, { from: 'hex' }); });
  $('#baseHex').addEventListener('blur', e => { e.target.value = state.base; });
  $('#randomBase').addEventListener('click', () => setBase(oklchToHex(0.45 + Math.random() * 0.35, 0.06 + Math.random() * 0.14, Math.random() * 360)));

  const modelSelect = $('#modelSelect');
  Object.entries(MODELS).forEach(([k, v]) => modelSelect.append(el('option', { value: k }, v)));
  const MODEL_HINTS = {
    ryb: 'The painter\'s wheel. Red↔green, blue↔orange and yellow↔violet are complements, which most people find most natural.',
    oklch: 'Rotates hue at constant perceived lightness, so every color carries the same visual weight.',
    hsl: 'The wheel most screen tools use. Fast, but blue↔yellow complements and lightness steps aren\'t perceptually even.',
  };
  modelSelect.addEventListener('change', () => {
    state.model = modelSelect.value;
    store.set('model', state.model);
    $('#modelHint').textContent = MODEL_HINTS[state.model];
    renderSchemes(); drawWheel();
  });
  $('#schemeSort').addEventListener('change', e => { state.sort = e.target.value; renderSchemes(); });
  $('#varyToggle').addEventListener('change', e => { state.vary = e.target.checked; store.set('vary', state.vary); renderSchemes(); drawWheel(); });
  const schemeColors = id => buildScheme(state.base, id, state.model, { vary: state.vary });

  function renderSchemes() {
    let list = SCHEMES.map(s => ({ s, colors: schemeColors(s.id) }));
    list.forEach(x => { x.score = harmony(x.colors); });
    if (state.sort === 'harmony') list.sort((a, b) => b.score - a.score);
    $('#schemeCards').replaceChildren(...list.map(({ s, colors }) => {
      const card = paletteCard({ title: s.name, blurb: s.blurb, colors, showProps: true, name: `${s.name} · ${state.base}` });
      const focus = () => { state.focusScheme = s.id; drawWheel(); };
      card.addEventListener('mouseenter', focus);
      card.addEventListener('focusin', focus);
      return card;
    }));
  }

  // Wheel: angle 0 at top, clockwise.
  const wheel = $('#wheel'), wctx = wheel.getContext('2d');
  function ringColor(angle) {
    if (state.model === 'oklch') return oklchToHex(0.72, 0.15, angle);
    const h = state.model === 'ryb' ? rybToHue(angle) : angle;
    return hslToHex({ h, s: 0.85, l: 0.55 });
  }
  function drawWheel() {
    const W = wheel.width, c = W / 2, rOut = W / 2 - 18, rIn = rOut - 56;
    const css = getComputedStyle(document.documentElement);
    wctx.clearRect(0, 0, W, W);
    for (let a = 0; a < 360; a += 1) {
      const a0 = (a - 90 - 0.6) * Math.PI / 180, a1 = (a - 90 + 1.6) * Math.PI / 180;
      wctx.beginPath();
      wctx.arc(c, c, rOut, a0, a1);
      wctx.arc(c, c, rIn, a1, a0, true);
      wctx.closePath();
      wctx.fillStyle = ringColor(a);
      wctx.fill();
    }
    // Center: the base color as a disc.
    wctx.beginPath(); wctx.arc(c, c, rIn - 40, 0, Math.PI * 2);
    wctx.fillStyle = state.base; wctx.fill();

    const scheme = SCHEMES.find(s => s.id === state.focusScheme);
    const colors = schemeColors(scheme.id);
    const ink = css.getPropertyValue('--ink').trim();
    const rMid = (rOut + rIn) / 2;
    const pts = colors.map(hex => {
      const ang = (wheelAngle(hex, state.model) - 90) * Math.PI / 180;
      return { hex, x: c + Math.cos(ang) * rMid, y: c + Math.sin(ang) * rMid, isBase: hex === state.base };
    });
    // Polygon joining scheme hues.
    if (pts.length > 1) {
      wctx.beginPath();
      pts.forEach((p, i) => (i ? wctx.lineTo(p.x, p.y) : wctx.moveTo(p.x, p.y)));
      if (pts.length > 2) wctx.closePath();
      wctx.strokeStyle = ink; wctx.lineWidth = 2.5; wctx.setLineDash([6, 6]); wctx.stroke(); wctx.setLineDash([]);
    }
    pts.forEach(p => {
      wctx.beginPath(); wctx.arc(p.x, p.y, p.isBase ? 19 : 14, 0, Math.PI * 2);
      wctx.fillStyle = p.hex; wctx.fill();
      wctx.lineWidth = 4; wctx.strokeStyle = '#fff'; wctx.stroke();
      wctx.lineWidth = 1.5; wctx.strokeStyle = 'rgba(0,0,0,.55)'; wctx.stroke();
    });
    $('#wheelCaption').textContent = `${scheme.name} · ${MODELS[state.model]}. Drag the ring to change hue.`;
  }
  function wheelPointer(e) {
    const r = wheel.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    const angle = mod(Math.atan2(x, -y) * 180 / Math.PI, 360);
    if (state.model === 'oklch') {
      const { L, C } = hexToOklch(state.base);
      setBase(oklchToHex(L, Math.max(C, 0.04), angle));
    } else {
      const { s, l } = hexToHsl(state.base);
      setBase(hslToHex({ h: state.model === 'ryb' ? rybToHue(angle) : angle, s: Math.max(s, 0.2), l }));
    }
  }
  let dragging = false;
  wheel.addEventListener('pointerdown', e => { dragging = true; wheel.setPointerCapture(e.pointerId); wheelPointer(e); });
  wheel.addEventListener('pointermove', e => { if (dragging) wheelPointer(e); });
  wheel.addEventListener('pointerup', () => { dragging = false; });

  // ---------- Mood tab ----------
  function moodDots(m) {
    return Moods.generate(m.id, { seed: 3, count: 1 })[0].colors.slice(0, 3);
  }
  function renderMoodList() {
    $('#moodList').replaceChildren(...Moods.MOODS.map(m => el('button', {
      role: 'radio', 'aria-checked': String(m.id === state.mood),
      onclick: () => { state.mood = m.id; state.seed = 1; renderMoodList(); renderMood(); },
    }, el('span', { class: 'mood-dots', 'aria-hidden': 'true' }, moodDots(m).map(c => el('i', { style: { background: c } }))), m.name)));
  }
  // Mood palettes persist between renders so locks and edits survive Shuffle.
  // Shuffle replaces palettes with nothing locked and rerolls the unlocked colors of the rest.
  let moodPals = null, rerolls = 0;
  const moodAnchor = () => (state.anchor ? state.base : null);
  const clonePals = pals => pals && pals.map(p => ({ ...p, colors: [...p.colors], locked: [...p.locked] }));
  function shuffleMood() {
    const before = clonePals(moodPals), seedBefore = state.seed, moodBefore = state.mood;
    pushUndo('shuffle', () => { moodPals = before; state.seed = seedBefore; state.mood = moodBefore; renderMoodList(); renderMood({ keep: true }); });
    state.seed++;
    const fresh = Moods.generate(state.mood, { seed: state.seed, count: 6, anchor: moodAnchor() });
    moodPals = fresh.map((r, i) => {
      const old = moodPals && moodPals[i];
      if (old && old.locked.some(Boolean)) {
        old.colors = Moods.reroll(state.mood, old.colors, old.locked, { seed: state.seed * 31 + i, anchor: moodAnchor() });
        return old;
      }
      return Object.assign(newPal(r.colors), { scheme: r.scheme });
    });
    renderMood({ keep: true });
  }
  function renderMood({ keep = false } = {}) {
    const mood = Moods.MOODS.find(m => m.id === state.mood);
    if (!keep || !moodPals) {
      moodPals = Moods.generate(mood.id, { seed: state.seed, count: 6, anchor: moodAnchor() })
        .map(r => Object.assign(newPal(r.colors), { scheme: r.scheme }));
    }
    $('#moodWhy').replaceChildren(
      el('p', {}, el('strong', {}, mood.name + '. '), mood.why),
      el('div', { class: 'srcs' }, 'Sources: ', mood.src.map(id => {
        const entry = Library.LIBRARY.find(x => x.id === id);
        return el('button', { class: 'src', onclick: () => showEntry(id) }, entry.title);
      })),
    );
    const schemeName = id => (SCHEMES.find(s => s.id === id) || { name: id }).name;
    $('#moodCards').replaceChildren(...moodPals.map((pal, i) => paletteCard({
      title: `${mood.name} — ${i + 1}`, blurb: `Structure: ${schemeName(pal.scheme).toLowerCase()}.`,
      pal, showPad: true, name: mood.name,
      onReroll: p => Moods.reroll(mood.id, p.colors, p.locked, { seed: state.seed * 997 + i * 31 + (++rerolls), anchor: moodAnchor() }),
      extraActions: [p => el('button', { class: 'btn tiny ghost', onclick: () => { setBase(p.colors[0]); showTab('harmony'); } }, 'Use lead as base')],
    })));
  }
  $('#shuffleMood').addEventListener('click', shuffleMood);
  $('#anchorToggle').addEventListener('change', e => { state.anchor = e.target.checked; renderMood(); });

  // ---------- Image tab ----------
  // The visible canvas shows the current study view; picking and extraction always read the
  // untouched original from an offscreen source canvas.
  const drop = $('#drop'), imgCanvas = $('#imgCanvas'), ictx = imgCanvas.getContext('2d');
  const srcCanvas = document.createElement('canvas'), sctx = srcCanvas.getContext('2d', { willReadFrequently: true });
  const loupe = $('#loupe'), lctx = $('#loupeCanvas').getContext('2d');
  const areaBox = $('#areaBox');
  const picked = [];
  let viewMode = 'color', region = null;

  function loadImageFile(file) {
    if (!file || !file.type.startsWith('image/')) { toast('That file isn\'t an image. Try a PNG, JPG, WebP or GIF.'); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1400, s = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * s), h = Math.round(img.height * s);
      srcCanvas.width = imgCanvas.width = w; srcCanvas.height = imgCanvas.height = h;
      sctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      imgCanvas.hidden = false; $('#dropEmpty').hidden = true; $('#imgHint').hidden = false; $('#imageTools').hidden = false;
      drop.classList.add('has-image');
      state.image = sctx.getImageData(0, 0, w, h);
      region = null; areaBox.hidden = true;
      setView(viewMode);
      extractFromImage();
    };
    img.onerror = () => { toast('That image couldn\'t be read. Try another file.'); URL.revokeObjectURL(url); };
    img.src = url;
  }

  const VIEW_NOTES = {
    color: '',
    value: 'Value view: color removed, lightness kept. If the image still reads clearly in gray, the values are doing their job.',
    notan3: 'Three values (notan): dark, mid and light. Strong images usually read even at this level.',
    notan5: 'Five values: a classic painter\'s value study. Look for a clear light, mid and dark pattern.',
    temp: null, // built with the counts
  };
  function setView(mode) {
    viewMode = mode;
    document.querySelectorAll('#viewModes button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === mode)));
    const note = $('#viewNote');
    if (!state.image) return;
    if (mode === 'color') {
      ictx.putImageData(state.image, 0, 0);
      note.hidden = true;
      return;
    }
    const { image, counts } = ImageTools.studyView(state.image, mode);
    ictx.putImageData(image, 0, 0);
    note.hidden = false;
    if (mode === 'temp') {
      const total = counts.warm + counts.cool + counts.neutral || 1;
      const pct = n => Math.round(n / total * 100) + '%';
      note.replaceChildren(
        el('span', { class: 'temp-key' }, el('i', { style: { background: 'rgb(232,96,60)' } }), 'Warm ' + pct(counts.warm)),
        el('span', { class: 'temp-key' }, el('i', { style: { background: 'rgb(60,120,232)' } }), 'Cool ' + pct(counts.cool)),
        el('span', { class: 'temp-key' }, el('i', { style: { background: '#999' } }), 'Neutral ' + pct(counts.neutral)),
        'Stronger tint means a stronger lean.');
    } else note.textContent = VIEW_NOTES[mode];
  }
  document.querySelectorAll('#viewModes button').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
  $('#newImage').addEventListener('click', () => $('#fileInput').click());

  function extractFromImage() {
    const res = $('#imageResults');
    res.replaceChildren(el('p', { class: 'hint' }, 'Extracting…'));
    setTimeout(() => {
      const data = region ? ImageTools.cropData(state.image, region) : state.image;
      const { dominant, harmonious } = ImageTools.extract(data, 10);
      const hexes = harmonious.map(c => c.hex);
      const where = region ? 'the selected area' : 'this image';
      res.replaceChildren(
        ...(region ? [el('div', { class: 'view-note' }, 'Showing colors from the selected area.',
          el('button', { class: 'btn tiny ghost', onclick: clearRegion }, 'Use whole image'))] : []),
        paletteCard({
          title: `Colors from ${where} that work together`,
          blurb: 'Up to five clearly distinct colors that score best together. The pick favors light–dark range, so the set works for text and backgrounds, and colors that cover more of the area.',
          colors: hexes, showProps: true, name: region ? 'From image area' : 'From image',
          extraActions: [el('button', { class: 'btn tiny ghost', onclick: extractFromImage }, 'Re-extract')],
        }),
        el('div', { class: 'card' },
          el('h3', { class: 'card-title' }, 'Most common colors'),
          el('div', { class: 'share-list' }, dominant.map(c => el('div', { class: 'share-row' },
            el('button', { class: 'sw', style: { background: c.hex }, title: 'Copy ' + c.hex, onclick: () => copy(c.hex, c.hex) }),
            el('span', { class: 'mono' }, c.hex),
            el('span', { class: 'bar-track' }, el('i', { style: { width: Math.max(2, c.share * 100) + '%' } })),
            el('button', { class: 'btn tiny ghost', onclick: () => { setBase(c.hex); showTab('harmony'); } }, 'Find matches'),
          ))),
          el('p', { class: 'hint' }, `Bars show each color's share of ${where}. "Find matches" opens harmony schemes for that color.`),
        ),
      );
    }, 20);
  }
  function clearRegion() { region = null; areaBox.hidden = true; extractFromImage(); }

  function pixelAt(e) {
    const r = imgCanvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) * imgCanvas.width / r.width);
    const y = Math.floor((e.clientY - r.top) * imgCanvas.height / r.height);
    return { x: Math.max(0, Math.min(imgCanvas.width - 1, x)), y: Math.max(0, Math.min(imgCanvas.height - 1, y)) };
  }
  // Average a 3×3 block of the original so a single noisy pixel doesn't skew the pick.
  function sampleHex(x, y) {
    const d = sctx.getImageData(Math.max(0, x - 1), Math.max(0, y - 1), 3, 3).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return Color.rgbToHex({ r: r / n / 255, g: g / n / 255, b: b / n / 255 });
  }
  function showLoupe(e) {
    const { x, y } = pixelAt(e);
    const dr = drop.getBoundingClientRect();
    loupe.hidden = false;
    loupe.style.left = (e.clientX - dr.left) + 'px';
    loupe.style.top = (e.clientY - dr.top) + 'px';
    lctx.imageSmoothingEnabled = false;
    lctx.clearRect(0, 0, 96, 96);
    lctx.drawImage(srcCanvas, x - 5, y - 5, 11, 11, 0, 0, 96, 96);
    lctx.strokeStyle = '#fff'; lctx.lineWidth = 1.5; lctx.strokeRect(96 / 2 - 4.4, 96 / 2 - 4.4, 8.8, 8.8);
    $('#loupeHex').textContent = sampleHex(x, y);
  }
  // Pointer: a click picks a pixel; a drag of more than a few pixels selects an area.
  let press = null;
  function drawAreaBox(a, b) {
    const cr = imgCanvas.getBoundingClientRect(), dr = drop.getBoundingClientRect();
    const sx = cr.width / imgCanvas.width;
    Object.assign(areaBox.style, {
      left: (cr.left - dr.left + Math.min(a.x, b.x) * sx) + 'px', top: (cr.top - dr.top + Math.min(a.y, b.y) * sx) + 'px',
      width: (Math.abs(b.x - a.x) * sx) + 'px', height: (Math.abs(b.y - a.y) * sx) + 'px',
    });
    areaBox.hidden = false;
  }
  imgCanvas.addEventListener('pointerdown', e => {
    imgCanvas.setPointerCapture(e.pointerId);
    press = { start: pixelAt(e), cx: e.clientX, cy: e.clientY, dragging: false };
  });
  imgCanvas.addEventListener('pointermove', e => {
    if (press) {
      if (!press.dragging && Math.hypot(e.clientX - press.cx, e.clientY - press.cy) > 6) { press.dragging = true; loupe.hidden = true; }
      if (press.dragging) { drawAreaBox(press.start, pixelAt(e)); return; }
    }
    if (e.pointerType !== 'touch') showLoupe(e);
  });
  imgCanvas.addEventListener('pointerup', e => {
    if (!press) return;
    const p = press; press = null;
    if (p.dragging) {
      const end = pixelAt(e);
      const x = Math.min(p.start.x, end.x), y = Math.min(p.start.y, end.y);
      const w = Math.abs(end.x - p.start.x) + 1, h = Math.abs(end.y - p.start.y) + 1;
      if (w * h < 64) { areaBox.hidden = true; toast('That area is too small. Drag a bigger box.'); return; }
      region = { x, y, w, h };
      extractFromImage();
      return;
    }
    const { x, y } = pixelAt(e);
    const hex = sampleHex(x, y);
    if (!picked.includes(hex)) picked.unshift(hex);
    if (picked.length > 12) picked.pop();
    renderPicked();
    toast('Picked ' + hex, hex);
  });
  imgCanvas.addEventListener('pointerleave', () => { if (!press) loupe.hidden = true; });
  window.addEventListener('resize', () => { if (region) drawAreaBox({ x: region.x, y: region.y }, { x: region.x + region.w - 1, y: region.y + region.h - 1 }); });

  function renderPicked() {
    const box = $('#picked');
    box.replaceChildren(...picked.map(hex => el('div', { class: 'picked-item' },
      el('button', { class: 'sw', style: { background: hex }, title: 'Copy ' + hex, onclick: () => copy(hex, hex) }),
      el('span', { class: 'mono' }, hex),
      el('div', { class: 'row' },
        el('button', { class: 'btn tiny ghost', title: 'Show harmony schemes for this color', onclick: () => { setBase(hex); showTab('harmony'); } }, 'Match'),
        el('button', { class: 'btn tiny ghost', title: 'Remove', 'aria-label': 'Remove ' + hex, onclick: () => { picked.splice(picked.indexOf(hex), 1); renderPicked(); } }, '×')),
    )));
    if (picked.length > 1) box.append(el('div', { class: 'picked-item' },
      el('button', { class: 'btn tiny', style: { marginTop: '10px' }, onclick: () => openPreview(picked.slice(0, 6).reverse()) }, 'Preview picked colors')));
  }
  $('#browse').addEventListener('click', () => $('#fileInput').click());
  $('#fileInput').addEventListener('change', e => { loadImageFile(e.target.files[0]); e.target.value = ''; });
  drop.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !state.image) $('#fileInput').click(); });
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => loadImageFile(e.dataTransfer.files[0]));
  document.addEventListener('paste', e => {
    const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
    if (item) { showTab('image'); loadImageFile(item.getAsFile()); }
  });

  // ---------- Preview tab ----------
  const ROLES = [
    ['bg', 'Background'], ['surface', 'Surface'], ['text', 'Text'], ['muted', 'Muted text'],
    ['primary', 'Primary'], ['secondary', 'Secondary'], ['accent', 'Accent'],
  ];
  function openPreview(colors) {
    state.preview.colors = [...new Set(colors)].slice(0, 6);
    state.preview.overrides = {};
    showTab('preview');
  }
  function currentRoles() {
    const p = state.preview;
    // Mood and image palettes often contain their own very light/dark anchors; keep those
    // out of the chromatic roles so the brand colors lead.
    const chromatic = p.colors.filter(c => { const { L, C } = hexToOklch(c); return C > 0.03 && L > 0.2 && L < 0.94; });
    const roles = uiPalette(chromatic.length ? chromatic : p.colors, { dark: p.theme === 'dark' });
    Object.assign(roles, p.overrides);
    return roles;
  }
  // Wrap a Preview edit so it can be undone.
  function previewSnapshot(label) {
    const p = state.preview;
    const snap = { colors: [...p.colors], overrides: { ...p.overrides }, theme: p.theme };
    pushUndo(label, () => {
      Object.assign(p, { colors: snap.colors, overrides: snap.overrides, theme: snap.theme });
      document.querySelectorAll('[data-theme]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.theme === p.theme)));
      renderPreview();
    });
  }
  // Replace a role's color everywhere it's used, so fixes carry into Save and Export.
  function applyRoleColor(role, hex, roles) {
    const p = state.preview, old = roles[role];
    const i = p.colors.indexOf(old);
    if (i >= 0) p.colors[i] = hex;
    for (const k in p.overrides) if (p.overrides[k] === old) p.overrides[k] = hex;
    p.overrides[role] = hex;
  }

  // Each check names the role a fix may change and the test the new color must pass.
  function contrastChecks(roles) {
    const on = fill => onColor(fill, roles);
    const fillPasses = target => c => contrast(c, onColor(c, roles)) >= target;
    return [
      { label: 'Body text on background', fg: roles.text, bg: roles.bg, large: false, role: 'text', passes: c => contrast(c, roles.bg) >= 4.5 },
      { label: 'Muted text on background', fg: roles.muted, bg: roles.bg, large: false, role: 'muted', passes: c => contrast(c, roles.bg) >= 4.5 },
      { label: 'Text on surface cards', fg: roles.text, bg: roles.surface, large: false, role: 'surface', passes: c => contrast(roles.text, c) >= 4.5 },
      { label: 'Button label on primary', fg: on(roles.primary), bg: roles.primary, large: false, role: 'primary', passes: fillPasses(4.5) },
      { label: 'Quote on secondary band', fg: on(roles.secondary), bg: roles.secondary, large: true, role: 'secondary', passes: fillPasses(3) },
      { label: 'Tag on accent', fg: on(roles.accent), bg: roles.accent, large: false, role: 'accent', passes: fillPasses(4.5) },
      // Links in body text are body text, so they need the full 4.5:1 (guide §7).
      { label: 'Links and logo (primary) on background', fg: roles.primary, bg: roles.bg, large: false, role: 'primary', passes: c => contrast(c, roles.bg) >= 4.5 },
      { label: 'Outline-button border vs background', fg: roles.secondary, bg: roles.bg, large: true, role: 'secondary', passes: c => contrast(c, roles.bg) >= 3 },
    ];
  }
  const checkFails = ck => contrast(ck.fg, ck.bg) < (ck.large ? 3 : 4.5);
  function fixCheck(ck, roles) {
    const fixed = Theory.nudgeToPass(roles[ck.role], ck.passes);
    if (!fixed) return false;
    applyRoleColor(ck.role, fixed, roles);
    return true;
  }
  function fixAll() {
    previewSnapshot('contrast fixes');
    // Fixes can interact (primary serves the logo and the button), so take a few passes.
    for (let pass = 0; pass < 3; pass++) {
      const roles = currentRoles();
      const failing = contrastChecks(roles).filter(checkFails);
      if (!failing.length) break;
      failing.forEach(ck => fixCheck(ck, currentRoles()));
    }
    renderPreview();
    const left = contrastChecks(currentRoles()).filter(checkFails).length;
    toast(left ? `Fixed what was possible; ${left} pair${left > 1 ? 's' : ''} still need a different color` : 'All pairs pass', null, UNDO_ACTION);
  }
  $('#fixAll').addEventListener('click', fixAll);

  function renderPreview() {
    const p = state.preview;
    if (!$('#tab-preview').hidden && location.hash.slice(1) !== paletteHash(p.colors)) history.replaceState(null, '', '#' + paletteHash(p.colors));
    // Palette editor
    $('#pvPalette').replaceChildren(
      ...p.colors.map((hex, i) => el('label', { class: 'pv-swatch', style: { background: hex }, title: hex + ' — click to change' },
        el('input', {
          type: 'color', value: hex.toLowerCase(), 'aria-label': 'Change color ' + (i + 1),
          onclick: () => previewSnapshot('color change'),
          oninput: e => {
            const old = p.colors[i];
            p.colors[i] = normalizeHex(e.target.value);
            for (const k in p.overrides) if (p.overrides[k] === old) p.overrides[k] = p.colors[i];
            renderPreview();
          },
        }),
        p.colors.length > 2 ? el('button', { 'aria-label': 'Remove ' + hex, onclick: e => {
          e.preventDefault(); previewSnapshot('removing ' + hex); p.colors.splice(i, 1); p.overrides = {}; renderPreview();
        } }, '×') : null)),
      ...(p.colors.length < 6 ? [el('button', { class: 'pv-add', title: 'Add a color', 'aria-label': 'Add a color', onclick: () => {
        previewSnapshot('adding a color'); p.colors.push(Theory.rotate(p.colors[0], 180, 'ryb')); renderPreview();
      } }, '+')] : []),
    );

    const roles = currentRoles();
    // Role mapping controls
    const auto = uiPalette(p.colors, { dark: p.theme === 'dark' });
    $('#roles').replaceChildren(...ROLES.map(([key, label]) => {
      const options = [...new Set([...p.colors, auto[key], roles[key]])];
      const sel = el('select', { 'aria-label': label + ' color', onchange: e => { previewSnapshot(label.toLowerCase() + ' change'); p.overrides[key] = e.target.value; renderPreview(); } },
        options.map(h => el('option', { value: h, selected: h === roles[key] }, h)));
      return el('label', { class: 'role' }, el('i', { style: { background: roles[key] } }), label, sel);
    }));

    // Apply (through CVD simulation if chosen)
    const sim = h => simulateCvd(h, p.cvd);
    const site = $('#site');
    site.dataset.layout = p.layout || 'website';
    const vars = {
      bg: roles.bg, surface: roles.surface, text: roles.text, muted: roles.muted,
      primary: roles.primary, secondary: roles.secondary, accent: roles.accent,
      'on-primary': onColor(roles.primary, roles), 'on-secondary': onColor(roles.secondary, roles), 'on-accent': onColor(roles.accent, roles),
    };
    Object.entries(vars).forEach(([k, v]) => site.style.setProperty('--s-' + k, sim(v)));

    // Contrast report (computed on the real colors), with a Fix for each failure
    const checks = contrastChecks(roles);
    $('#contrastTable').replaceChildren(...checks.map(ck => {
      const ratio = contrast(ck.fg, ck.bg), lvl = wcagLevel(ratio, ck.large);
      const fails = checkFails(ck);
      return el('tr', {},
        el('td', {}, ck.label, ck.large ? el('span', { class: 'hint' }, ' (large/UI)') : null),
        el('td', {}, el('span', { class: 'pair', style: { background: sim(ck.bg), color: sim(ck.fg) } }, 'Aa')),
        el('td', {}, ratio.toFixed(2) + ':1'),
        el('td', {}, fails
          ? el('button', { class: 'btn fix', title: `Adjust the ${ck.role} color's lightness just enough to pass`, onclick: () => {
            previewSnapshot('contrast fix');
            if (fixCheck(ck, roles)) { renderPreview(); toast('Fixed ' + ck.label.toLowerCase(), currentRoles()[ck.role], UNDO_ACTION); }
            else { undoStack.pop(); toast('No lightness change fixes this. Try a different color for ' + ck.role + '.'); }
          } }, 'Fix')
          : el('span', { class: 'badge' }, lvl)));
    }));
    $('#fixAll').hidden = !checks.some(checkFails);

    // Balance: 60-30-10 using the roles.
    const parts = [[roles.bg, 60], [roles.surface, 18], [roles.secondary, 12], [roles.primary, 7], [roles.accent, 3]];
    $('#balance').replaceChildren(...parts.map(([c, w]) => el('i', { style: { background: sim(c), width: w + '%' }, title: `${c} · ${w}%` })));
    const prop = proportions(p.colors);
    $('#balanceNote').textContent = 'Roughly 60% neutral background, 30% secondary surfaces, 10% primary and accent. Itten\'s proportions for your raw colors: ' +
      p.colors.map((c, i) => `${c} ${Math.round(prop[i] * 100)}%`).join(', ') + '.';
  }
  document.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => {
    if (state.preview.theme === b.dataset.theme) return;
    previewSnapshot('theme switch');
    state.preview.theme = b.dataset.theme;
    state.preview.overrides = {};
    document.querySelectorAll('[data-theme]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderPreview();
  }));
  document.querySelectorAll('[data-layout]').forEach(b => b.addEventListener('click', () => {
    state.preview.layout = b.dataset.layout;
    document.querySelectorAll('#layoutSeg button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderPreview();
  }));
  $('#cvdSelect').addEventListener('change', e => { state.preview.cvd = e.target.value; renderPreview(); });
  $('#pvSave').addEventListener('click', () => savePalette(state.preview.colors, 'From preview'));
  $('#pvScales').addEventListener('click', () => {
    const r = currentRoles();
    openScales([r.primary, r.secondary, r.accent], ['primary', 'secondary', 'accent']);
  });
  $('#pvShare').addEventListener('click', () => copyShareLink(state.preview.colors));
  $('#pvSheet').addEventListener('click', openSheet);

  function copyShareLink(colors) {
    const link = shareLink(colors);
    navigator.clipboard.writeText(link).then(
      () => toast(location.protocol === 'file:' ? 'Link copied. It works on this computer now, and for anyone once the app is online.' : 'Link copied'),
      () => toast('Copy blocked by the browser. The link is in the address bar.'));
  }

  // ---------- Tints & shades ----------
  let scalesState = { colors: [], names: [] };
  function openScales(colors, names) {
    colors = [...new Set(colors)];
    scalesState = { colors, names: names || colors.map((_, i) => 'color-' + (i + 1)) };
    $('#scalesBody').replaceChildren(...colors.map((hex, row) => el('div', { class: 'scale-row' },
      el('b', { title: hex }, scalesState.names[row]),
      ...Theory.scale(hex).map(s => {
        const on = bestText(s.hex), ratio = contrast(s.hex, on);
        return el('button', {
          type: 'button', class: 'scale-step' + (s.source ? ' source' : ''), style: { background: s.hex, color: on },
          title: `${s.step} · ${s.hex} · ${on === '#FFFFFF' ? 'white' : 'dark'} text ${ratio.toFixed(1)}:1 — click to copy`,
          onclick: () => copy(s.hex, s.hex),
        }, el('span', {}, s.step), el('small', {}, s.hex.slice(1)), el('small', {}, `${on === '#FFFFFF' ? 'W' : 'D'} ${ratio.toFixed(1)}`));
      }))));
    $('#scalesDialog').showModal();
  }
  const scalesFor = () => scalesState.colors.map((hex, i) => ({ name: scalesState.names[i], steps: Theory.scale(hex) }));
  $('#scalesCopyCss').addEventListener('click', () => copy(':root {\n' + scalesFor().map(({ name, steps }) =>
    steps.map(s => `  --${name}-${s.step}: ${s.hex};`).join('\n')).join('\n\n') + '\n}\n'));
  $('#scalesCopyTw').addEventListener('click', () => copy('// tailwind.config.js → theme.extend.colors\ncolors: {\n' + scalesFor().map(({ name, steps }) =>
    `  '${name}': {\n` + steps.map(s => `    ${s.step}: '${s.hex}',`).join('\n') + '\n  },').join('\n') + '\n}\n'));

  // ---------- Brand sheet ----------
  let sheetCanvas = null;
  async function renderSheet() {
    sheetCanvas = await BrandSheet.render({ name: $('#sheetName').value.trim() || 'Brand colors', roles: currentRoles() });
    $('#sheetImg').src = sheetCanvas.toDataURL('image/png');
  }
  async function openSheet() {
    $('#sheetDialog').showModal();
    await renderSheet();
  }
  let sheetTimer;
  $('#sheetName').addEventListener('input', () => { clearTimeout(sheetTimer); sheetTimer = setTimeout(renderSheet, 300); });
  const sheetFile = () => ($('#sheetName').value.trim() || 'brand-colors').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  $('#sheetPng').addEventListener('click', () => sheetCanvas && sheetCanvas.toBlob(b => SwatchFiles.download(b, sheetFile() + '.png')));
  $('#sheetPdf').addEventListener('click', () => {
    if (!sheetCanvas) return;
    const w = window.open('', '_blank');
    if (!w) { toast('Pop-up blocked. Allow pop-ups for this page, or download the PNG.'); return; }
    w.document.write(`<!doctype html><title>${sheetFile()}</title><style>@page{size:auto;margin:10mm}body{margin:0}img{width:100%;display:block}</style>` +
      `<img src="${sheetCanvas.toDataURL('image/png')}" onload="setTimeout(()=>print(),200)">`);
    w.document.close();
  });

  // ---------- Saved ----------
  let savedQuery = '', savedTag = null;
  function persistSaved() { store.set('saved', state.saved); $('#savedCount').textContent = state.saved.length; }
  function savePalette(colors, name) {
    const key = colors.join(',');
    if (state.saved.some(s => s.colors.join(',') === key)) { toast('Already saved'); return; }
    state.saved.unshift({ id: Date.now(), name: name || 'Palette', tags: [], colors: [...colors], at: new Date().toISOString() });
    persistSaved();
    toast('Saved to Saved palettes', colors[0]);
  }
  const parseTags = s => [...new Set(s.split(',').map(t => t.trim().toLowerCase()).filter(Boolean))];
  function matchesSaved(s) {
    if (savedTag && !(s.tags || []).includes(savedTag)) return false;
    const q = savedQuery.trim().toLowerCase().replace(/^#/, '');
    if (!q) return true;
    return s.name.toLowerCase().includes(q) || (s.tags || []).some(t => t.includes(q)) || s.colors.some(c => c.toLowerCase().includes(q));
  }
  function renderSaved() {
    const box = $('#savedCards');
    const allTags = [...new Set(state.saved.flatMap(s => s.tags || []))].sort();
    if (savedTag && !allTags.includes(savedTag)) savedTag = null;
    $('#tagFilter').replaceChildren(...(allTags.length ? [
      el('button', { class: 'src', 'aria-pressed': String(!savedTag), onclick: () => { savedTag = null; renderSaved(); } }, 'All'),
      ...allTags.map(t => el('button', { class: 'src', 'aria-pressed': String(savedTag === t), onclick: () => { savedTag = savedTag === t ? null : t; renderSaved(); } }, '#' + t)),
    ] : []));
    if (!state.saved.length) {
      box.replaceChildren(el('p', { class: 'empty' }, 'No saved palettes yet. Use "Save" on any palette in Harmony, Mood, Image or Preview to keep it here.'));
      return;
    }
    const list = state.saved.filter(matchesSaved);
    if (!list.length) { box.replaceChildren(el('p', { class: 'empty' }, 'No saved palettes match. Try a different name, tag or hex code.')); return; }
    box.replaceChildren(...list.map(s => paletteCard({
      title: el('input', { class: 'title-input', value: s.name, 'aria-label': 'Palette name', onchange: e => { s.name = e.target.value.trim() || 'Palette'; persistSaved(); } }),
      meta: el('label', { class: 'tags-row' }, 'Tags',
        el('input', { value: (s.tags || []).join(', '), placeholder: 'e.g. client, warm, logo', 'aria-label': 'Tags, separated by commas',
          onchange: e => { s.tags = parseTags(e.target.value); persistSaved(); renderSaved(); } })),
      blurb: 'Saved ' + new Date(s.at).toLocaleDateString(), colors: s.colors, showProps: true, name: s.name,
      onChange: pal => { s.colors = [...pal.colors]; persistSaved(); },
      extraActions: [el('button', { class: 'btn tiny ghost', onclick: () => {
        const index = state.saved.indexOf(s);
        state.saved.splice(index, 1); persistSaved(); renderSaved();
        pushUndo('delete of ' + s.name, () => { state.saved.splice(index, 0, s); persistSaved(); renderSaved(); });
        toast('Deleted ' + s.name, s.colors[0], UNDO_ACTION);
      } }, 'Delete')],
    })));
  }
  $('#savedSearch').addEventListener('input', e => { savedQuery = e.target.value; renderSaved(); });

  // ---------- Export ----------
  const scaleObj = hex => Object.fromEntries(Theory.scale(hex).map(s => [s.step, s.hex]));
  const FORMATS = {
    'CSS': (c, roles) => ':root {\n' + c.map((h, i) => `  --color-${i + 1}: ${h};`).join('\n') + '\n\n' +
      Object.entries(roles).map(([k, v]) => `  --${k}: ${v};`).join('\n') + '\n}\n',
    'SCSS': (c, roles) => c.map((h, i) => `$color-${i + 1}: ${h};`).join('\n') + '\n\n' + Object.entries(roles).map(([k, v]) => `$${k}: ${v};`).join('\n') + '\n',
    'Tailwind': (c, roles) => {
      const block = (name, hex) => `  '${name}': {\n` + Object.entries(scaleObj(hex)).map(([k, v]) => `    ${k}: '${v}',`).join('\n') + `\n    DEFAULT: '${hex}',\n  },`;
      return '// tailwind.config.js → theme.extend.colors\n// Full 50–950 scales for the brand roles; DEFAULT is your exact color.\ncolors: {\n' +
        [block('primary', roles.primary), block('secondary', roles.secondary), block('accent', roles.accent)].join('\n') + '\n' +
        ['bg', 'surface', 'text', 'muted'].map(k => `  '${k}': '${roles[k]}',`).join('\n') + '\n}\n';
    },
    'JSON': (c, roles) => JSON.stringify({ palette: c, roles, scales: Object.fromEntries(c.map(h => [h, scaleObj(h)])) }, null, 2) + '\n',
    'Hex list': c => c.join('\n') + '\n',
  };
  let exportState = { colors: [], name: '', fmt: 'CSS' };
  function renderExport() {
    const roles = uiPalette(exportState.colors);
    $('#exportText').value = FORMATS[exportState.fmt](exportState.colors, roles);
    $('#exportFormats').replaceChildren(...Object.keys(FORMATS).map(f => el('button', {
      type: 'button', 'aria-pressed': String(f === exportState.fmt), onclick: () => { exportState.fmt = f; renderExport(); },
    }, f)));
  }
  function openExport(colors, name) {
    exportState = { ...exportState, colors: [...colors], name };
    renderExport();
    $('#exportDialog').showModal();
  }
  const exportFile = () => (exportState.name || 'palette').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'palette';
  $('#exportCopy').addEventListener('click', () => copy($('#exportText').value));
  $('#exportLink').addEventListener('click', () => copyShareLink(exportState.colors));
  $('#exportDownload').addEventListener('click', () => {
    const ext = { CSS: 'css', SCSS: 'scss', Tailwind: 'js', JSON: 'json', 'Hex list': 'txt' }[exportState.fmt];
    SwatchFiles.download(new Blob([$('#exportText').value], { type: 'text/plain' }), `${exportFile()}.${ext}`);
  });
  document.querySelectorAll('[data-art]').forEach(b => b.addEventListener('click', () => {
    const { colors, name } = exportState, label = name || 'Swatchbench';
    const names = colors.map(c => `${describe(c)} ${c}`);
    const file = {
      procreate: [SwatchFiles.procreate(colors, label), '.swatches'],
      ase: [SwatchFiles.ase(colors, names), '.ase'],
      gpl: [SwatchFiles.gpl(colors, label, names), '.gpl'],
    }[b.dataset.art];
    SwatchFiles.download(file[0], exportFile() + file[1]);
    toast('Downloaded ' + exportFile() + file[1]);
  }));

  // ---------- Theory ----------
  const CATS = ['All', 'Models', 'Harmony', 'Emotion', 'Branding', 'Practice'];
  const EV_LABEL = { standard: 'Standard', empirical: 'Empirical', mixed: 'Mixed', heuristic: 'Heuristic' };
  function renderTheory() {
    $('#theoryFilter').replaceChildren(...CATS.map(c => el('button', {
      'aria-pressed': String(c === state.theoryFilter), onclick: () => { state.theoryFilter = c; renderTheory(); },
    }, c)));
    const list = Library.LIBRARY.filter(e => state.theoryFilter === 'All' || e.cat === state.theoryFilter);
    $('#theoryList').replaceChildren(...list.map(e => el('article', { class: 'entry', id: 'entry-' + e.id },
      el('div', { class: 'entry-meta' },
        el('span', { class: 'ev ' + e.evidence }, EV_LABEL[e.evidence]),
        el('span', { class: 'entry-year' }, [e.cat, e.year].filter(Boolean).join(' · '))),
      el('h3', {}, e.title),
      el('p', { class: 'who' }, e.who),
      el('p', {}, e.body),
      el('p', { class: 'use' }, el('b', {}, 'In this app: '), e.use),
    )));
  }
  function showEntry(id) {
    state.theoryFilter = 'All';
    showTab('theory');
    const node = document.getElementById('entry-' + id);
    if (!node) return;
    node.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    node.classList.add('flash');
    setTimeout(() => node.classList.remove('flash'), 1600);
  }

  // ---------- Boot ----------
  modelSelect.value = state.model;
  $('#varyToggle').checked = state.vary;
  $('#modelHint').textContent = MODEL_HINTS[state.model];
  $('#savedCount').textContent = state.saved.length;
  setGround(store.get('ground', 'light'));
  renderMoodList();
  setBase(state.base);
  function route() {
    const hash = decodeURIComponent(location.hash.slice(1));
    const shared = parsePaletteHash(hash);
    if (shared) { state.preview.colors = shared; state.preview.overrides = {}; showTab('preview'); }
    else showTab(hash.split('/')[0]);
  }
  window.addEventListener('hashchange', route);
  route();

  // Offline install. Service workers only run over http(s), so this does nothing when the
  // file is opened straight from disk.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
  }
})();
