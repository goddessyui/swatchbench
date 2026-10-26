/* Image sampling and palette extraction.
   Extraction runs k-means in OKLab (perceptually even distances), then picks the subset
   of extracted colors that scores best on the Ou & Luo harmony model. */
(function (global) {
  'use strict';
  const { rgbToOklab, rgbToHex, hexToOklch } = global.Color;
  const { harmony } = global.Theory;

  // Downsample pixels into OKLab points. Transparent pixels are skipped.
  function samplePixels(imageData, maxPoints = 12000) {
    const { data, width, height } = imageData;
    const total = width * height;
    const step = Math.max(1, Math.floor(total / maxPoints));
    const pts = [];
    for (let i = 0; i < total; i += step) {
      const o = i * 4;
      if (data[o + 3] < 128) continue;
      const rgb = { r: data[o] / 255, g: data[o + 1] / 255, b: data[o + 2] / 255 };
      const lab = rgbToOklab(rgb);
      pts.push([lab.L, lab.a, lab.b, rgb]);
    }
    return pts;
  }

  // k-means++ seeding, then Lloyd iterations.
  function kmeans(pts, k, iters = 14) {
    if (pts.length === 0) return [];
    k = Math.min(k, pts.length);
    const d2 = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
    const centers = [pts[Math.floor(pts.length / 2)].slice(0, 3)];
    while (centers.length < k) {
      const dists = pts.map(p => Math.min(...centers.map(c => d2(p, c))));
      const sum = dists.reduce((a, b) => a + b, 0);
      let t = Math.random() * sum, idx = 0;
      while (t > dists[idx] && idx < dists.length - 1) t -= dists[idx++];
      centers.push(pts[idx].slice(0, 3));
    }
    let assign = new Array(pts.length).fill(0);
    for (let it = 0; it < iters; it++) {
      assign = pts.map(p => {
        let best = 0, bd = Infinity;
        centers.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; best = i; } });
        return best;
      });
      const acc = centers.map(() => [0, 0, 0, 0]);
      pts.forEach((p, i) => { const a = acc[assign[i]]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; });
      acc.forEach((a, i) => { if (a[3]) centers[i] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
    }
    // Report the average sRGB of each cluster (avoids OKLab→sRGB gamut issues).
    const sums = centers.map(() => ({ r: 0, g: 0, b: 0, n: 0 }));
    pts.forEach((p, i) => { const s = sums[assign[i]]; s.r += p[3].r; s.g += p[3].g; s.b += p[3].b; s.n++; });
    return sums.filter(s => s.n > 0).map(s => ({
      hex: rgbToHex({ r: s.r / s.n, g: s.g / s.n, b: s.b / s.n }),
      share: s.n / pts.length,
    })).sort((a, b) => b.share - a.share);
  }

  // Merge clusters that are visually near-identical.
  function dedupe(colors, minDist = 0.045) {
    const out = [];
    colors.forEach(c => {
      const lab = rgbToOklab(global.Color.hexToRgb(c.hex));
      const twin = out.find(o => Math.hypot(o.lab.L - lab.L, o.lab.a - lab.a, o.lab.b - lab.b) < minDist);
      if (twin) twin.share += c.share; else out.push({ ...c, lab });
    });
    return out.map(({ hex, share }) => ({ hex, share }));
  }

  function* combos(arr, k, start = 0, acc = []) {
    if (acc.length === k) { yield acc; return; }
    for (let i = start; i < arr.length; i++) yield* combos(arr, k, i + 1, [...acc, arr[i]]);
  }

  // Best-harmonizing subset. Small weight for coverage so the result still represents the image.
  // The harmony model rewards similar colors, so on its own it would return five shades of
  // the same tan. Members must be clearly distinct (Moon & Spencer's "no ambiguity") and
  // light–dark range is rewarded so the set is usable for text and backgrounds.
  function harmoniousSubset(colors, size = 5) {
    const labs = new Map(colors.map(c => [c, rgbToOklab(global.Color.hexToRgb(c.hex))]));
    const gap = (a, b) => { const x = labs.get(a), y = labs.get(b); return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b); };
    for (let n = Math.min(size, colors.length); n >= 2; n--) {
      for (const minGap of [0.1, 0.07]) {
        let best = null, bestScore = -Infinity;
        for (const set of combos(colors, n)) {
          let ok = true;
          for (let i = 0; i < n && ok; i++) for (let j = i + 1; j < n; j++) if (gap(set[i], set[j]) < minGap) { ok = false; break; }
          if (!ok) continue;
          const hexes = set.map(c => c.hex);
          const coverage = set.reduce((a, c) => a + c.share, 0);
          const Ls = hexes.map(h => hexToOklch(h).L);
          const spread = Math.max(...Ls) - Math.min(...Ls);
          const score = harmony(hexes) + 0.4 * coverage + 0.8 * spread;
          if (score > bestScore) { bestScore = score; best = set; }
        }
        if (best) return best;
      }
    }
    return colors.slice(0, size);
  }

  function extract(imageData, k = 10) {
    const pts = samplePixels(imageData);
    const all = dedupe(kmeans(pts, k));
    // Vivid colors that cover little area (a red flower) still matter: add the most
    // saturated cluster from a finer pass if it isn't already represented.
    const fine = kmeans(pts, 18).filter(c => c.share > 0.004);
    const vivid = fine.sort((a, b) => hexToOklch(b.hex).C - hexToOklch(a.hex).C)[0];
    const pool = vivid ? dedupe([...all, { ...vivid, share: Math.min(vivid.share, 0.02) }]) : all;
    return {
      dominant: pool.slice().sort((a, b) => b.share - a.share),
      harmonious: harmoniousSubset(pool.slice(0, 12), 5).slice().sort((a, b) => hexToOklch(b.hex).L - hexToOklch(a.hex).L),
    };
  }

  // ---------- Study views ----------
  // value:  grayscale by luminance — what's left when hue and saturation are removed.
  // notan3 / notan5: lightness bands by CIE L* (a painter's value study / notan).
  // temp:   warm–cool map. Each pixel's OKLab chroma is projected onto the orange↔blue axis
  //         (OKLCH hue 55° vs 235°); low-chroma pixels stay gray.
  const toLin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const fromLin = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  const BANDS3 = [0.13, 0.5, 0.92], BANDS5 = [0.08, 0.3, 0.5, 0.72, 0.95];
  const WARM = [232, 96, 60], COOL = [60, 120, 232];

  function studyView(src, mode) {
    const out = new ImageData(src.width, src.height);
    const s = src.data, d = out.data;
    const axis = 55 * Math.PI / 180, ax = Math.cos(axis), ay = Math.sin(axis);
    const counts = mode === 'temp' ? { warm: 0, cool: 0, neutral: 0 } : null;
    for (let i = 0; i < s.length; i += 4) {
      const r = s[i] / 255, g = s[i + 1] / 255, b = s[i + 2] / 255;
      const Y = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
      const Lstar = Y > 216 / 24389 ? 116 * Math.cbrt(Y) - 16 : Y * 24389 / 27;
      let v;
      if (mode === 'value') v = fromLin(Y);
      else if (mode === 'notan3' || mode === 'notan5') {
        const bands = mode === 'notan3' ? BANDS3 : BANDS5;
        v = bands[Math.min(bands.length - 1, Math.floor(Lstar / 100 * bands.length))];
      }
      if (mode === 'temp') {
        const lab = rgbToOklab({ r, g, b });
        const t = lab.a * ax + lab.b * ay;              // + warm, − cool
        const gray = fromLin(Y) * 255;
        const k = Math.min(1, Math.abs(t) / 0.1);
        const tint = t > 0 ? WARM : COOL;
        if (Math.abs(t) < 0.02) counts.neutral++; else if (t > 0) counts.warm++; else counts.cool++;
        for (let c = 0; c < 3; c++) d[i + c] = gray * (1 - k * 0.85) + tint[c] * k * 0.85;
      } else {
        const g8 = Math.round(v * 255);
        d[i] = d[i + 1] = d[i + 2] = g8;
      }
      d[i + 3] = s[i + 3];
    }
    return { image: out, counts };
  }

  function cropData(src, { x, y, w, h }) {
    const out = new ImageData(w, h);
    for (let row = 0; row < h; row++) {
      const from = ((y + row) * src.width + x) * 4;
      out.data.set(src.data.subarray(from, from + w * 4), row * w * 4);
    }
    return out;
  }

  global.ImageTools = { extract, studyView, cropData };
})(window);
