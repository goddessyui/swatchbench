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
      else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'html') n.innerHTML = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(k => k != null && n.append(k.nodeType ? k : document.createTextNode(k)));
    return n;
  }

  let toastTimer;
  function toast(msg, hex) {
    const t = $('#toast');
    t.replaceChildren(...(hex ? [el('i', { style: { background: hex } })] : []), msg);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }
  async function copy(text, hex) {
    try { await navigator.clipboard.writeText(text); toast('Copied ' + (text.length > 24 ? 'to clipboard' : text), hex); }
    catch { toast('Copy blocked by the browser — select the text and copy it manually'); }
  }

  // ---------- Tabs ----------
  const TABS = ['harmony', 'mood', 'image', 'preview', 'saved', 'theory'];
  function showTab(name) {
    if (!TABS.includes(name)) name = 'harmony';
    document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    TABS.forEach(t => { $('#tab-' + t).hidden = t !== name; });
    if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
    if (name === 'mood') renderMood();
    if (name === 'preview') renderPreview();
    if (name === 'saved') renderSaved();
    if (name === 'theory') renderTheory();
  }
  document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // ---------- Ground ----------
  function setGround(g) {
    document.documentElement.dataset.ground = g;
    document.querySelectorAll('.ground button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ground === g)));
    store.set('ground', g);
    drawWheel();
  }
  document.querySelectorAll('.ground button').forEach(b => b.addEventListener('click', () => setGround(b.dataset.ground)));

  // ---------- Shared palette card ----------
  function chip(hex) {
    return el('button', {
      class: 'chip', style: { background: hex, color: bestText(hex) }, title: `${hex} · ${describe(hex)} — click to copy`,
      'aria-label': `${describe(hex)} ${hex}, copy`, onclick: () => copy(hex, hex),
    }, el('span', {}, hex));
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

  function paletteCard({ title, blurb, colors, showProps = false, showPad = false, extraActions = [], name }) {
    const ch = harmony(colors);
    return el('article', { class: 'card' },
      el('div', { class: 'card-head' },
        el('h3', { class: 'card-title' }, title),
        el('span', { class: 'score', title: 'Average Ou & Luo (2006) harmony score across all pairs. Above 0 tends to read as harmonious.' },
          el('b', {}, harmonyLabel(ch)), ' ', (ch >= 0 ? '+' : '') + ch.toFixed(2))),
      blurb ? el('p', { class: 'card-blurb' }, blurb) : null,
      el('div', { class: 'strip' }, colors.map(chip)),
      el('div', { class: 'hexes' }, colors.map(c => el('span', {}, c))),
      showProps ? propBar(colors) : null,
      showPad ? padBars(colors) : null,
      el('div', { class: 'actions' },
        el('button', { class: 'btn tiny', onclick: () => openPreview(colors) }, 'Preview on a site'),
        el('button', { class: 'btn tiny ghost', onclick: () => savePalette(colors, name || title) }, 'Save'),
        el('button', { class: 'btn tiny ghost', onclick: () => openExport(colors, name || title) }, 'Export'),
        ...extraActions),
    );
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
  function renderMood() {
    const mood = Moods.MOODS.find(m => m.id === state.mood);
    const results = Moods.generate(mood.id, { seed: state.seed, count: 6, anchor: state.anchor ? state.base : null });
    $('#moodWhy').replaceChildren(
      el('p', {}, el('strong', {}, mood.name + '. '), mood.why),
      el('div', { class: 'srcs' }, 'Sources: ', mood.src.map(id => {
        const entry = Library.LIBRARY.find(x => x.id === id);
        return el('button', { class: 'src', onclick: () => showEntry(id) }, entry.title);
      })),
    );
    const schemeName = id => (SCHEMES.find(s => s.id === id) || { name: id }).name;
    $('#moodCards').replaceChildren(...results.map((r, i) => paletteCard({
      title: `${mood.name} — ${i + 1}`, blurb: `Structure: ${schemeName(r.scheme).toLowerCase()}.`,
      colors: r.colors, showPad: true, name: mood.name,
      extraActions: [el('button', { class: 'btn tiny ghost', onclick: () => { setBase(r.colors[0]); showTab('harmony'); } }, 'Use lead as base')],
    })));
  }
  $('#shuffleMood').addEventListener('click', () => { state.seed++; renderMood(); });
  $('#anchorToggle').addEventListener('change', e => { state.anchor = e.target.checked; renderMood(); });

  // ---------- Image tab ----------
  const drop = $('#drop'), imgCanvas = $('#imgCanvas'), ictx = imgCanvas.getContext('2d', { willReadFrequently: true });
  const loupe = $('#loupe'), lctx = $('#loupeCanvas').getContext('2d');
  const picked = [];

  function loadImageFile(file) {
    if (!file || !file.type.startsWith('image/')) { toast('That file isn\'t an image. Try a PNG, JPG, WebP or GIF.'); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1400, s = Math.min(1, max / Math.max(img.width, img.height));
      imgCanvas.width = Math.round(img.width * s); imgCanvas.height = Math.round(img.height * s);
      ictx.drawImage(img, 0, 0, imgCanvas.width, imgCanvas.height);
      URL.revokeObjectURL(url);
      imgCanvas.hidden = false; $('#dropEmpty').hidden = true; $('#imgHint').hidden = false;
      drop.classList.add('has-image');
      state.image = ictx.getImageData(0, 0, imgCanvas.width, imgCanvas.height);
      extractFromImage();
    };
    img.onerror = () => { toast('That image couldn\'t be read. Try another file.'); URL.revokeObjectURL(url); };
    img.src = url;
  }
  function extractFromImage() {
    const res = $('#imageResults');
    res.replaceChildren(el('p', { class: 'hint' }, 'Extracting…'));
    setTimeout(() => {
      const { dominant, harmonious } = ImageTools.extract(state.image, 10);
      const hexes = harmonious.map(c => c.hex);
      res.replaceChildren(
        paletteCard({
          title: 'Colors from this image that work together',
          blurb: 'Up to five clearly distinct colors from the image that score best together. The pick favors light–dark range, so the set works for text and backgrounds, and colors that cover more of the image.',
          colors: hexes, showProps: true, name: 'From image',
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
          el('p', { class: 'hint' }, 'Bars show each color\'s share of the image. "Find matches" opens harmony schemes for that color.'),
        ),
      );
    }, 20);
  }
  function pixelAt(e) {
    const r = imgCanvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) * imgCanvas.width / r.width);
    const y = Math.floor((e.clientY - r.top) * imgCanvas.height / r.height);
    return { x: Math.max(0, Math.min(imgCanvas.width - 1, x)), y: Math.max(0, Math.min(imgCanvas.height - 1, y)), r };
  }
  // Average a 3×3 block so a single noisy pixel doesn't skew the pick.
  function sampleHex(x, y) {
    const d = ictx.getImageData(Math.max(0, x - 1), Math.max(0, y - 1), 3, 3).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return Color.rgbToHex({ r: r / n / 255, g: g / n / 255, b: b / n / 255 });
  }
  imgCanvas.addEventListener('pointermove', e => {
    const { x, y, r } = pixelAt(e);
    const dr = drop.getBoundingClientRect();
    loupe.hidden = false;
    loupe.style.left = (e.clientX - dr.left) + 'px';
    loupe.style.top = (e.clientY - dr.top) + 'px';
    lctx.imageSmoothingEnabled = false;
    lctx.clearRect(0, 0, 96, 96);
    lctx.drawImage(imgCanvas, x - 5, y - 5, 11, 11, 0, 0, 96, 96);
    lctx.strokeStyle = '#fff'; lctx.lineWidth = 1.5; lctx.strokeRect(96 / 2 - 4.4, 96 / 2 - 4.4, 8.8, 8.8);
    $('#loupeHex').textContent = sampleHex(x, y);
    void r;
  });
  imgCanvas.addEventListener('pointerleave', () => { loupe.hidden = true; });
  imgCanvas.addEventListener('click', e => {
    const { x, y } = pixelAt(e);
    const hex = sampleHex(x, y);
    if (!picked.includes(hex)) picked.unshift(hex);
    if (picked.length > 12) picked.pop();
    renderPicked();
    toast('Picked ' + hex, hex);
  });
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
  $('#fileInput').addEventListener('change', e => loadImageFile(e.target.files[0]));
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
  function renderPreview() {
    const p = state.preview;
    // Palette editor
    $('#pvPalette').replaceChildren(
      ...p.colors.map((hex, i) => el('label', { class: 'pv-swatch', style: { background: hex }, title: hex + ' — click to change' },
        el('input', { type: 'color', value: hex.toLowerCase(), 'aria-label': 'Change color ' + (i + 1), oninput: e => {
          const old = p.colors[i];
          p.colors[i] = normalizeHex(e.target.value);
          for (const k in p.overrides) if (p.overrides[k] === old) p.overrides[k] = p.colors[i];
          renderPreview();
        } }),
        p.colors.length > 2 ? el('button', { 'aria-label': 'Remove ' + hex, onclick: e => { e.preventDefault(); p.colors.splice(i, 1); p.overrides = {}; renderPreview(); } }, '×') : null)),
      p.colors.length < 6 ? el('button', { class: 'pv-add', title: 'Add a color', 'aria-label': 'Add a color', onclick: () => {
        p.colors.push(Theory.rotate(p.colors[0], 180, 'ryb')); renderPreview();
      } }, '+') : null,
    );

    const roles = currentRoles();
    // Role mapping controls
    const auto = uiPalette(p.colors, { dark: p.theme === 'dark' });
    $('#roles').replaceChildren(...ROLES.map(([key, label]) => {
      const options = [...new Set([...p.colors, auto[key], roles[key]])];
      const sel = el('select', { 'aria-label': label + ' color', onchange: e => { p.overrides[key] = e.target.value; renderPreview(); } },
        options.map(h => el('option', { value: h, selected: h === roles[key] }, h)));
      return el('label', { class: 'role' }, el('i', { style: { background: roles[key] } }), label, sel);
    }));

    // Apply (through CVD simulation if chosen)
    const sim = h => simulateCvd(h, p.cvd);
    const site = $('#site');
    const vars = {
      bg: roles.bg, surface: roles.surface, text: roles.text, muted: roles.muted,
      primary: roles.primary, secondary: roles.secondary, accent: roles.accent,
      'on-primary': onColor(roles.primary, roles), 'on-secondary': onColor(roles.secondary, roles), 'on-accent': onColor(roles.accent, roles),
    };
    Object.entries(vars).forEach(([k, v]) => site.style.setProperty('--s-' + k, sim(v)));

    // Contrast report (computed on the real colors)
    const checks = [
      ['Body text on background', roles.text, roles.bg, false],
      ['Muted text on background', roles.muted, roles.bg, false],
      ['Text on surface cards', roles.text, roles.surface, false],
      ['Button label on primary', vars['on-primary'], roles.primary, false],
      ['Quote on secondary band', vars['on-secondary'], roles.secondary, true],
      ['Tag on accent', vars['on-accent'], roles.accent, false],
      ['Logo (primary) on background', roles.primary, roles.bg, true],
      ['Ghost-button border vs background', roles.secondary, roles.bg, true],
    ];
    $('#contrastTable').replaceChildren(...checks.map(([label, fg, bg, large]) => {
      const ratio = contrast(fg, bg), lvl = wcagLevel(ratio, large);
      return el('tr', {},
        el('td', {}, label, large ? el('span', { class: 'hint' }, ' (large/UI)') : null),
        el('td', {}, el('span', { class: 'pair', style: { background: sim(bg), color: sim(fg) } }, 'Aa')),
        el('td', {}, ratio.toFixed(2) + ':1'),
        el('td', {}, el('span', { class: 'badge' + (lvl === 'Fail' ? ' fail' : '') }, lvl)));
    }));

    // Balance: 60-30-10 using the roles.
    const parts = [[roles.bg, 60], [roles.surface, 18], [roles.secondary, 12], [roles.primary, 7], [roles.accent, 3]];
    $('#balance').replaceChildren(...parts.map(([c, w]) => el('i', { style: { background: sim(c), width: w + '%' }, title: `${c} · ${w}%` })));
    const prop = proportions(p.colors);
    $('#balanceNote').textContent = 'Roughly 60% neutral background, 30% secondary surfaces, 10% primary and accent. Itten\'s proportions for your raw colors: ' +
      p.colors.map((c, i) => `${c} ${Math.round(prop[i] * 100)}%`).join(', ') + '.';
  }
  document.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => {
    state.preview.theme = b.dataset.theme;
    state.preview.overrides = {};
    document.querySelectorAll('[data-theme]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderPreview();
  }));
  $('#cvdSelect').addEventListener('change', e => { state.preview.cvd = e.target.value; renderPreview(); });
  $('#pvSave').addEventListener('click', () => savePalette(state.preview.colors, 'From preview'));

  // ---------- Saved ----------
  function persistSaved() { store.set('saved', state.saved); $('#savedCount').textContent = state.saved.length; }
  function savePalette(colors, name) {
    const key = colors.join(',');
    if (state.saved.some(s => s.colors.join(',') === key)) { toast('Already saved'); return; }
    state.saved.unshift({ id: Date.now(), name: name || 'Palette', colors: [...colors], at: new Date().toISOString() });
    persistSaved();
    toast('Saved to Saved palettes', colors[0]);
  }
  function renderSaved() {
    const box = $('#savedCards');
    if (!state.saved.length) {
      box.replaceChildren(el('p', { class: 'empty' }, 'No saved palettes yet. Use "Save" on any palette in Harmony, Mood, Image or Preview to keep it here.'));
      return;
    }
    box.replaceChildren(...state.saved.map(s => paletteCard({
      title: s.name, blurb: 'Saved ' + new Date(s.at).toLocaleDateString(), colors: s.colors, showProps: true,
      extraActions: [el('button', { class: 'btn tiny ghost', onclick: () => {
        state.saved = state.saved.filter(x => x.id !== s.id); persistSaved(); renderSaved(); toast('Deleted ' + s.name);
      } }, 'Delete')],
    })));
  }

  // ---------- Export ----------
  const FORMATS = {
    'CSS': (c, roles) => ':root {\n' + c.map((h, i) => `  --color-${i + 1}: ${h};`).join('\n') + '\n\n' +
      Object.entries(roles).map(([k, v]) => `  --${k}: ${v};`).join('\n') + '\n}\n',
    'SCSS': (c, roles) => c.map((h, i) => `$color-${i + 1}: ${h};`).join('\n') + '\n\n' + Object.entries(roles).map(([k, v]) => `$${k}: ${v};`).join('\n') + '\n',
    'Tailwind': (c, roles) => '// tailwind.config.js → theme.extend.colors\ncolors: {\n' +
      Object.entries(roles).map(([k, v]) => `  ${k}: '${v}',`).join('\n') + '\n  palette: {\n' + c.map((h, i) => `    ${(i + 1) * 100}: '${h}',`).join('\n') + '\n  },\n}\n',
    'JSON': (c, roles) => JSON.stringify({ palette: c, roles }, null, 2) + '\n',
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
  $('#exportCopy').addEventListener('click', () => copy($('#exportText').value));
  $('#exportDownload').addEventListener('click', () => {
    const ext = { CSS: 'css', SCSS: 'scss', Tailwind: 'js', JSON: 'json', 'Hex list': 'txt' }[exportState.fmt];
    const blob = new Blob([$('#exportText').value], { type: 'text/plain' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `palette.${ext}` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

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
  showTab(location.hash.slice(1));
})();
