/* One-page brand color guide, drawn on a canvas so it can be saved as PNG or printed to PDF. */
import { hexToRgb, hexToOklch, contrast, formatRatio, wcagLevel, bestText, describe } from './color';
import { cmykText } from './print';
import type { Hex, RGB } from './color';
import { scale } from './theory';
import type { Roles } from './theory';

const W = 1600, PAD = 80;
const SERIF = '"Instrument Serif", Georgia, serif';
const SANS = '"IBM Plex Sans Variable", "IBM Plex Sans", "Segoe UI", system-ui, sans-serif';
const MONO = '"IBM Plex Mono", Consolas, monospace';

function rgbText(hex: Hex): string {
  const { r, g, b } = hexToRgb(hex) as RGB;
  return [r, g, b].map(v => Math.round(v * 255)).join(' ');
}

/** Sets the largest font size from `max` down to `min` at which `s` fits `width`, and returns
    `s`, shortened with an ellipsis if it doesn't fit even at `min`. */
function fitText(g: CanvasRenderingContext2D, s: string, width: number, family: string, max: number, min: number): string {
  for (let size = max; size >= min; size -= 4) {
    g.font = `400 ${size}px ${family}`;
    if (g.measureText(s).width <= width) return s;
  }
  let cut = [...s];
  while (cut.length > 1 && g.measureText(cut.join('').trimEnd() + '…').width > width) cut = cut.slice(0, -1);
  return cut.join('').trimEnd() + '…';
}

export async function render({ name = 'Brand colors', roles }: { name?: string; roles: Roles }): Promise<HTMLCanvasElement> {
  // Canvas text doesn't make the browser fetch a font; load every face the sheet draws with.
  await Promise.all([
    '400 16px "IBM Plex Mono"', '500 16px "IBM Plex Mono"',
    '400 16px "IBM Plex Sans Variable"', '500 16px "IBM Plex Sans Variable"', '600 16px "IBM Plex Sans Variable"',
    '400 16px "Instrument Serif"',
  ].map(f => document.fonts.load(f))).catch(() => {});
  try { await document.fonts.ready; } catch { /* fonts optional */ }
  const brand: [string, Hex][] = [['Primary', roles.primary], ['Secondary', roles.secondary], ['Accent', roles.accent]];
  const base: [string, Hex][] = [['Background', roles.bg], ['Surface', roles.surface], ['Text', roles.text], ['Muted text', roles.muted]];
  const H = 1880;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
  const ink = '#18181A', ink2 = '#5E5E61', rule = '#DADAD8';
  const text = (s: string, x: number, y: number, font: string, color = ink, align: CanvasTextAlign = 'left') => {
    g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y);
  };
  const line = (y: number) => { g.fillStyle = rule; g.fillRect(PAD, y, W - PAD * 2, 1); };

  // Header. A long name steps down in size to fit the width, then is shortened with an ellipsis.
  const title = fitText(g, name, W - PAD * 2, SERIF, 76, 44); // leaves g.font at the fitted size
  text(title, PAD, 140, g.font);
  text('Color guide', PAD, 186, `500 22px ${SANS}`, ink2);
  text(new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), W - PAD, 186, `400 20px ${SANS}`, ink2, 'right');
  line(220);

  // Brand colors: big chips
  text('BRAND COLORS', PAD, 280, `600 16px ${SANS}`, ink2);
  text('CMYK values are approximate: ask your printer for a proof.', W - PAD, 280, `400 16px ${SANS}`, ink2, 'right');
  const bw = (W - PAD * 2 - 40 * 2) / 3;
  brand.forEach(([label, hex], i) => {
    const x = PAD + i * (bw + 40), y = 304;
    g.fillStyle = hex; g.fillRect(x, y, bw, 260);
    const on = bestText(hex, ['#FFFFFF', '#111111', roles.text, roles.bg]);
    text('Aa', x + 28, y + 74, `400 56px ${SERIF}`, on);
    const ratio = contrast(hex, on);
    text(`${formatRatio(ratio, 1)}:1 ${wcagLevel(ratio)}`, x + bw - 24, y + 52, `500 18px ${MONO}`, on, 'right');
    text(label, x, y + 300, `600 24px ${SANS}`);
    text(describe(hex), x, y + 332, `400 19px ${SANS}`, ink2);
    text(`HEX  ${hex}`, x, y + 372, `400 19px ${MONO}`);
    text(`RGB  ${rgbText(hex)}`, x, y + 402, `400 19px ${MONO}`);
    const ok = hexToOklch(hex);
    text(`OKLCH  ${(ok.L * 100).toFixed(1)}% ${ok.C.toFixed(3)} ${Math.round(ok.H)}`, x, y + 432, `400 19px ${MONO}`);
    text(`CMYK  ${cmykText(hex)}`, x, y + 462, `400 19px ${MONO}`);
  });

  // Interface colors: smaller chips
  let y0 = 820;
  text('INTERFACE COLORS', PAD, y0, `600 16px ${SANS}`, ink2);
  const sw = (W - PAD * 2 - 30 * 3) / 4;
  base.forEach(([label, hex], i) => {
    const x = PAD + i * (sw + 30), y = y0 + 24;
    g.fillStyle = hex; g.fillRect(x, y, sw, 120);
    g.strokeStyle = rule; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, sw - 1, 119);
    text(label, x, y + 156, `600 20px ${SANS}`);
    text(hex, x, y + 184, `400 18px ${MONO}`, ink2);
  });

  // Usage proportions (60-30-10)
  y0 = 1100;
  text('USAGE', PAD, y0, `600 16px ${SANS}`, ink2);
  const parts: [string, Hex, number][] = [['Background', roles.bg, 60], ['Surface', roles.surface, 18], ['Secondary', roles.secondary, 12], ['Primary', roles.primary, 7], ['Accent', roles.accent, 3]];
  let x = PAD;
  const barW = W - PAD * 2;
  parts.forEach(([label, hex, pct]) => {
    const w = barW * pct / 100;
    g.fillStyle = hex; g.fillRect(x, y0 + 24, w, 56);
    text(`${label} ${pct}%`, x, y0 + 112, `400 17px ${SANS}`, ink2);
    x += w;
  });
  g.strokeStyle = rule; g.strokeRect(PAD + 0.5, y0 + 24.5, barW - 1, 55);

  // Tint & shade scales
  y0 = 1290;
  text('TINTS & SHADES', PAD, y0, `600 16px ${SANS}`, ink2);
  brand.forEach(([label, hex], row) => {
    const steps = scale(hex), y = y0 + 30 + row * 96;
    const cw = (W - PAD * 2 - 160) / steps.length;
    text(label, PAD, y + 44, `500 19px ${SANS}`);
    steps.forEach((s, i) => {
      const cx = PAD + 160 + i * cw;
      g.fillStyle = s.hex; g.fillRect(cx, y, cw - 4, 64);
      const on = bestText(s.hex);
      text(String(s.step), cx + 8, y + 22, `500 13px ${MONO}`, on);
      text(s.hex.slice(1), cx + 8, y + 56, `400 12px ${MONO}`, on);
      if (s.source) { g.fillStyle = on; g.beginPath(); g.arc(cx + cw - 16, y + 16, 4, 0, Math.PI * 2); g.fill(); }
    });
  });

  // Type sample on the real background
  y0 = 1640;
  g.fillStyle = roles.bg; g.fillRect(PAD, y0, W - PAD * 2, 160);
  g.strokeStyle = rule; g.strokeRect(PAD + 0.5, y0 + 0.5, W - PAD * 2 - 1, 159);
  text('Headline in brand color', PAD + 40, y0 + 72, `400 48px ${SERIF}`, roles.primary);
  text('Body text sits here in the text color, with muted text for supporting details.', PAD + 40, y0 + 114, `400 21px ${SANS}`, roles.text);
  text(`Body ${formatRatio(contrast(roles.text, roles.bg), 1)}:1 · Muted ${formatRatio(contrast(roles.muted, roles.bg), 1)}:1`, PAD + 40, y0 + 142, `400 16px ${MONO}`, roles.muted);
  text('Made with Swatchbench', W - PAD, H - 30, `400 15px ${SANS}`, '#9A9A99', 'right');
  return cv;
}
