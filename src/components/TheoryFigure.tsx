/* One small picture per Theory entry, drawn from the app's own color math (no image files).
   Pictures marked "Your colors" use the palette on the Mockups tab and the base color, so the
   idea shows working on the reader's own colors. The art is hidden from screen readers; the
   caption under it says what the picture shows. */
import type { ReactNode } from 'react'
import * as Color from '../lib/color'
import * as Theory from '../lib/theory'
import * as Moods from '../lib/moods'
import type { Hex } from '../lib/color'
import { currentRoles } from '../state/helpers'
import { fixCvdClashes } from '../lib/cvd'
import { asPrinted } from '../lib/print'
import { useStore } from '../state/store'

const gray = (h: Hex) => Color.simulateCvd(h, 'achromatopsia')
const wheelStops = (color: (deg: number) => Hex) =>
  Array.from({ length: 13 }, (_, i) => `${color(i * 30)} ${i * 30}deg`).join(', ')
/** The color of `hex`'s hue and chroma whose contrast on white is closest to `target`. */
function atContrast(hex: Hex, target: number): Hex {
  const { C, H } = Color.hexToOklch(hex)
  let best = hex, gap = Infinity
  for (let L = 0.05; L <= 0.98; L += 0.005) {
    const c = Color.oklchToHex(L, C, H), d = Math.abs(Color.contrast(c, '#FFFFFF') - target)
    if (d < gap) { gap = d; best = c }
  }
  return best
}

const Chips = ({ colors, label }: { colors: Hex[]; label?: string }) => (
  <div className="tf-row">{label && <span>{label}</span>}<div className="tf-chips">{colors.map((c, i) => <i key={i} style={{ background: c }} />)}</div></div>
)
const Pair = ({ a, b, label }: { a: Hex; b: Hex; label: string }) => (
  <div className="tf-row"><span>{label}</span><div className="tf-chips"><i style={{ background: a }} /><i style={{ background: b }} /></div></div>
)
const Tag = ({ hex, children }: { hex: Hex; children: ReactNode }) => (
  <div className="tf-tag"><i style={{ background: hex }} /><span>{children}</span></div>
)

interface Figure { art: ReactNode; caption: string; yours?: boolean }

function figure(id: string, palette: Hex[], base: Hex, roles: ReturnType<typeof currentRoles>): Figure | null {
  const H = Color.hexToOklch(base).H
  switch (id) {
    case 'newton': return {
      art: <div className="tf-wheel" style={{ background: 'conic-gradient(#E53935 0 51deg, #FB8C00 0 103deg, #FDD835 0 154deg, #43A047 0 206deg, #1E88E5 0 257deg, #3949AB 0 309deg, #8E24AA 0)' }} />,
      caption: 'Newton\'s seven colors bent into a circle, with red meeting violet. Colors across the circle from each other are related.',
    }
    case 'goethe': {
      const vals: [Hex, string, number][] = [['#F4D03F', 'yellow', 9], ['#F39C12', 'orange', 8], ['#E53935', 'red', 6], ['#43A047', 'green', 6], ['#1E88E5', 'blue', 4], ['#7D3C98', 'violet', 3]]
      return {
        art: <div className="tf-bars">{vals.map(([c, n, v]) => <div key={n}><i style={{ background: c, height: v * 10 + '%' }} /><span>{n} {v}</span></div>)}</div>,
        caption: 'The "light values" Itten credited to Goethe (they come from Schopenhauer): how bright each hue feels, from yellow (9) down to violet (3).',
      }
    }
    case 'ryb': {
      // Pure blue shows the difference best; a mid blue lands on orange on both wheels.
      const blue: Hex = '#0000FF', ryb = Theory.rotate(blue, 180, 'ryb'), scr = Theory.rotate(blue, 180, 'hsl')
      return {
        art: <>
          <div className="tf-wheels">
            <div><div className="tf-wheel small" style={{ background: `conic-gradient(${wheelStops(a => Color.hslToHex({ h: Theory.rybToHue(a), s: 0.85, l: 0.55 }))})` }} /><span>Painter's wheel</span></div>
            <div><div className="tf-wheel small" style={{ background: `conic-gradient(${wheelStops(a => Color.hslToHex({ h: a, s: 0.85, l: 0.55 }))})` }} /><span>Screen wheel</span></div>
          </div>
          <Pair a={blue} b={ryb} label="Painter's" />
          <Pair a={blue} b={scr} label="Screen" />
        </>,
        caption: `Pure blue and its opposite on each wheel: ${Color.describe(ryb)} on the painter's wheel, ${Color.describe(scr)} on the screen wheel. The same "complement" depends on which wheel you use.`,
      }
    }
    case 'hsl': {
      const row = [0, 60, 120, 180, 240, 300].map(h => Color.hslToHex({ h, s: 1, l: 0.5 }))
      return {
        art: <><Chips label="HSL 50%" colors={row} /><Chips label="as gray" colors={row.map(gray)} /></>,
        caption: 'Six hues all at "50% lightness" in HSL. Turned to gray, yellow and cyan are nearly white and blue is dark: the numbers say equal, your eye says not.',
      }
    }
    case 'munsell': {
      const Ls = [0.92, 0.8, 0.68, 0.56, 0.44, 0.32], Cs = [0.02, 0.06, 0.1, 0.14, 0.18, 0.22, 0.26]
      return {
        art: <div className="tf-tree">{Ls.map(L => Cs.map(C => {
          const hex = Color.oklchToHex(L, C, H), ok = Math.abs(Color.hexToOklch(hex).C - C) < 0.012
          return <i key={L + '-' + C} style={ok ? { background: hex } : undefined} />
        }))}</div>,
        caption: 'One hue of your base color, light to dark (rows) and gray to vivid (columns). Gaps are colors screens can\'t show. Each hue reaches its most vivid at a different lightness, which is why Munsell\'s "color tree" is lopsided.', yours: true,
      }
    }
    case 'cielab': return {
      art: <>
        <div className="tf-row"><span>CIELAB</span><div className="tf-grad" style={{ background: 'linear-gradient(in lab to right, #0000FF, #FFFFFF)' }} /></div>
        <div className="tf-row"><span>OKLab</span><div className="tf-grad" style={{ background: 'linear-gradient(in oklab to right, #0000FF, #FFFFFF)' }} /></div>
      </>,
      caption: 'Blue fading to white. Mixed in CIELAB it drifts toward purple on the way; OKLab, built later to fix this, keeps it blue.',
    }
    case 'oklch': {
      const row = [29, 110, 142, 195, 264, 328].map(h => Color.oklchToHex(0.7, 0.13, h))
      return {
        art: <><Chips label="OKLCH 70%" colors={row} /><Chips label="as gray" colors={row.map(gray)} /></>,
        caption: 'Six hues at the same OKLCH lightness. Turned to gray they nearly match, so the colors carry much more even weight. Compare the HSL picture, where they don\'t.',
      }
    }
    case 'chevreul': return {
      art: <div className="tf-surround"><div style={{ background: '#1C1C1E' }}><i /></div><div style={{ background: '#FFFFFF' }}><i /></div></div>,
      caption: 'Both small squares are exactly the same gray (#808080). The dark surround makes it look lighter; the white surround makes it look darker.',
    }
    case 'itten': {
      const c: [Hex, Hex, string][] = [['#E53935', '#1E88E5', 'hue'], ['#222222', '#EEEEEE', 'light–dark'], ['#2B6CB0', '#E8833A', 'cold–warm'], ['#E53935', '#2E9E5B', 'complementary'], ['#C2272D', '#A08283', 'saturation'], ['#5B2C83', '#F4D03F', 'extension']]
      return {
        art: <div className="tf-grid3">{c.map(([a, b, n]) => <div key={n}><div className={'tf-duo' + (n === 'extension' ? ' ext' : '')}><i style={{ background: a }} /><i style={{ background: b }} /></div><span>{n}</span></div>)}</div>,
        caption: 'Six of Itten\'s seven contrasts as color pairs. The seventh, simultaneous contrast, is the gray-square picture under Chevreul.',
      }
    }
    case 'extension': return {
      art: <>
        <div className="tf-row"><span>1 : 1</span><div className="tf-chips"><i style={{ background: '#F4D03F' }} /><i style={{ background: '#5B2C83' }} /></div></div>
        <div className="tf-row"><span>3 : 9</span><div className="tf-chips"><i style={{ background: '#F4D03F', flex: 3 }} /><i style={{ background: '#5B2C83', flex: 9 }} /></div></div>
      </>,
      caption: 'Top: equal areas, and the yellow shouts. Bottom: yellow at a quarter of the area (3 : 9), and the two feel balanced.',
    }
    case 'moon': {
      const { L, C } = Color.hexToOklch(base)
      return {
        art: <>
          <Pair a={base} b={Theory.rotate(base, 180, 'ryb')} label="Clear contrast" />
          <Pair a={base} b={Color.oklchToHex(Math.min(0.95, L + 0.18), C * 0.7, H)} label="Clear similarity" />
          <Pair a={base} b={Color.oklchToHex(Math.min(0.97, L + 0.035), C, H + 6)} label="Almost the same" />
        </>,
        caption: `Your base color beside three partners. Clear contrast and clear similarity read as chosen; "almost the same" reads as a mistake.`, yours: true,
      }
    }
    case 'albers': return {
      art: <div className="tf-surround"><div style={{ background: '#E8C547' }}><i style={{ background: '#A08A78' }} /></div><div style={{ background: '#4B2E83' }}><i style={{ background: '#A08A78' }} /></div></div>,
      caption: 'One color (#A08A78) on two grounds. On yellow it looks grayish violet; on violet it looks warm tan.',
    }
    case 'ouluo': {
      const cols = [...new Set(palette)].slice(0, 4)
      const pairs = cols.flatMap((a, i) => cols.slice(i + 1).map(b => ({ a, b, s: Theory.ouLuo(a, b) }))).sort((x, y) => y.s - x.s).slice(0, 4)
      return {
        art: <>{pairs.map(({ a, b, s }) => <Pair key={a + b} a={a} b={b} label={(s >= 0 ? '+' : '') + s.toFixed(2)} />)}</>,
        caption: 'Every pair from your palette with its Ou & Luo score. Above zero tends to look harmonious; below zero, less so.', yours: true,
      }
    }
    case 'odonovan': {
      const pals: [string, Hex[]][] = [['Yours', [...new Set(palette)]], ['Calm', Moods.generate('calm', { seed: 3, count: 1 })[0].colors], ['Neon', ['#FF00FF', '#00FFFF', '#FFFF00', '#FF3300']]]
      return {
        art: <>{pals.map(([n, c]) => <Chips key={n} label={n} colors={c} />)}<div className="tf-note">{pals.map(([n, c]) => <span key={n}>{n}: {Theory.harmonyLabel(Theory.paletteScore(c)).toLowerCase()}</span>)}</div></>,
        caption: 'Your palette, a calm one, and a fully saturated one, with the harmony word this app gives each. Testing the study\'s data, this app found very saturated colors pull ratings down.', yours: true,
      }
    }
    case 'schloss': return {
      art: <>
        <Pair a={base} b={Theory.rotate(base, 30, 'ryb')} label="Similar hues" />
        <Pair a={base} b={Theory.rotate(base, 180, 'ryb')} label="Opposite hues" />
        <div className="tf-surround"><div style={{ background: Color.oklchToHex(0.95, 0.02, H) }}><i style={{ background: base }} /></div><div style={{ background: Color.oklchToHex(Color.hexToOklch(base).L, 0.03, H) }}><i style={{ background: base }} /></div></div>
      </>,
      caption: 'Similar hues are judged more harmonious than opposite ones. Below: your base color on a light ground (strong light–dark contrast, liked more) and on a ground of the same lightness (liked less).', yours: true,
    }
    case 'valdez': {
      const Ls = [0.86, 0.7, 0.54, 0.38], Cs = [0.02, 0.06, 0.1, 0.14, 0.18]
      return {
        art: <><div className="tf-tree five">{Ls.map(L => Cs.map(C => <i key={L + '-' + C} style={{ background: Color.oklchToHex(L, C, H) }} />))}</div>
          <div className="tf-axis"><span>dull</span><span>vivid</span></div>
          <div className="tf-note"><span>lighter: more pleasant, calmer</span><span>more vivid: more exciting</span><span>darker: more powerful</span></div></>,
        caption: 'Your base color\'s hue from light (top) to dark, and dull (left) to vivid.', yours: true,
      }
    }
    case 'jonauskaite': return {
      art: <div className="tf-tags"><Tag hex="#D32F2F">love, anger</Tag><Tag hex="#FBC02D">joy</Tag><Tag hex="#111111">sadness, fear</Tag><Tag hex="#F48FB1">love</Tag></div>,
      caption: 'The strongest color–emotion links found across 30 nations.',
    }
    case 'kobayashi': return {
      art: <div className="tf-map">
        <span className="tf-map-y">soft ↑ hard ↓</span><span className="tf-map-x">warm ← → cool</span>
        <div style={{ left: '8%', top: '10%' }}><Chips colors={['#F4C2C2', '#F7D6E0', '#FFF1E6']} /><span>romantic</span></div>
        <div style={{ left: '56%', top: '10%' }}><Chips colors={['#B8A9C9', '#D6D2E0', '#8E8AA6']} /><span>elegant</span></div>
        <div style={{ left: '8%', top: '58%' }}><Chips colors={['#D32F2F', '#FB8C00', '#111111']} /><span>dynamic</span></div>
        <div style={{ left: '56%', top: '58%' }}><Chips colors={['#5B2333', '#7B4B2A', '#2E3B2F']} /><span>classic</span></div>
      </div>,
      caption: 'Kobayashi\'s two axes with four of his image words. Positions are approximate.',
    }
    case 'palmer': return {
      art: <div className="tf-tags"><Tag hex="#6FA8DC">clear sky, clean water: widely liked</Tag><Tag hex="#6B6B1E">mold, waste: widely disliked</Tag></div>,
      caption: 'People like a color about as much as they like the things it reminds them of.',
    }
    case 'elliot': return {
      art: <div className="tf-cards">
        <div><b style={{ color: '#C62828' }}>62 / 100</b><span>On a test: signals danger</span></div>
        <div><b style={{ color: '#C62828' }}>♥</b><span>On a date: signals attraction</span></div>
      </div>,
      caption: 'The same red in two settings. Large replications later found these effects smaller or absent.',
    }
    case 'hurlbert': return {
      art: <div className="tf-bars low"><div><i style={{ background: '#1E88E5', height: '90%' }} /><span>blue: everyone</span></div><div><i style={{ background: '#B04A8C', height: '30%' }} /><span>reddish-purple: a small shift, women</span></div></div>,
      caption: 'Blue came out on top for everyone; the shift toward reddish-purple was small and later varied by culture. Bar heights are illustrative.',
    }
    case 'labrecque': return {
      art: <div className="tf-tags"><Tag hex="#1E5AA8">competence</Tag><Tag hex="#D32F2F">excitement</Tag><Tag hex="#FFFFFF">sincerity</Tag><Tag hex="#4A148C">sophistication</Tag><Tag hex="#6D4C41">ruggedness</Tag></div>,
      caption: 'Hues and the brand personality they were linked with.',
    }
    case 'myths': return {
      art: <div className="tf-myth"><b>90%</b><span>A range (62–90%) from a review of snap judgments, not a measurement of buying</span></div>,
      caption: 'The famous figure, and what it actually was.',
    }
    case 'culture': return {
      art: <div className="tf-tags"><Tag hex="#FFFFFF">white: purity (much of the West), mourning (parts of East Asia)</Tag><Tag hex="#D32F2F">red: luck (China), danger (many Western interfaces)</Tag><Tag hex="#2E7D32">green: tied to Islam in many Muslim-majority countries</Tag></div>,
      caption: 'Some colors carry opposite meanings in different places.',
    }
    case 'sixty': return {
      art: <><div className="tf-chips tall"><i style={{ background: roles.bg, flex: 60 }} /><i style={{ background: roles.secondary, flex: 30 }} /><i style={{ background: roles.primary, flex: 10 }} /></div>
        <div className="tf-axis"><span>60% background</span><span>30% secondary</span><span>10% accent</span></div></>,
      caption: 'Your palette split 60 / 30 / 10, using the roles from the Mockups tab.', yours: true,
    }
    case 'wcag': {
      const p = roles.primary
      const lines: [Hex, string][] = [[atContrast(p, 2), 'Fails'], [atContrast(p, 4.6), 'AA'], [atContrast(p, 7.2), 'AAA']]
      return {
        art: <div className="tf-lines">{lines.map(([c, g]) => <div key={g} style={{ color: c }}>Book a table for tonight<b style={{ color: '#18181B' }}>{Color.formatRatio(Color.contrast(c, '#FFFFFF'), 1)}:1 {g}</b></div>)}</div>,
        caption: 'The same sentence on white at three contrast levels, in your primary color\'s hue. 4.5:1 is the usual minimum for websites.', yours: true,
      }
    }
    case 'apca': {
      const bg: Hex = '#767676'
      const w = Color.apca('#FFFFFF', bg), k = Color.apca('#000000', bg)
      return {
        art: <div className="tf-lines">
          <div style={{ background: bg, color: '#FFFFFF' }}>White on gray<b>{Color.formatRatio(Color.contrast('#FFFFFF', bg), 1)}:1 · Lc {Math.round(Math.abs(w))}</b></div>
          <div style={{ background: bg, color: '#000000' }}>Black on gray<b>{Color.formatRatio(Color.contrast('#000000', bg), 1)}:1 · Lc {Math.round(Math.abs(k))}</b></div>
        </div>,
        caption: `WCAG 2 scores these two about the same (around 4.5:1). APCA tells them apart: Lc ${Math.round(Math.abs(w))} for white and Lc ${Math.round(Math.abs(k))} for black.`,
      }
    }
    case 'cvd': {
      const cols = [...new Set(palette)].slice(0, 5)
      return {
        art: <>{([['none', 'Typical'], ['protanopia', 'Red-blind'], ['deuteranopia', 'Green-blind'], ['tritanopia', 'Blue-blind'], ['achromatopsia', 'No color']] as const)
          .map(([t, l]) => <Chips key={t} label={l} colors={cols.map(c => Color.simulateCvd(c, t))} />)}</>,
        caption: 'Your palette as each kind of color-vision deficiency sees it. Colors that merge in a row are hard to tell apart for those people.', yours: true,
      }
    }
    case 'neutral': {
      const p = roles.primary, pH = Color.hexToOklch(p).H
      const panel = (bg: Hex, ink: Hex, label: string) => (
        <div style={{ background: bg, color: ink }}><span>{label}</span><b style={{ background: p, color: Color.bestText(p) }}>Button</b></div>
      )
      return {
        art: <div className="tf-panels">{panel('#F2F2F2', '#333333', 'Pure gray')}{panel(Color.oklchToHex(0.955, 0.015, pH), Color.oklchToHex(0.3, 0.03, pH), 'Tinted toward your primary')}</div>,
        caption: 'Your primary color on a pure gray and on a gray tinted a few percent toward it. The tinted one looks like it belongs.', yours: true,
      }
    }
    case 'cvdcheck': {
      // A red and green that merge for green-blind vision, before and after Fix.
      const pair: Hex[] = ['#E53935', '#43A047'], fixed = fixCvdClashes(pair)
      const green = (h: Hex) => Color.simulateCvd(h, 'deuteranopia')
      return {
        art: <><Chips label="Typical" colors={pair} /><Chips label="Green-blind" colors={pair.map(green)} />
          <Chips label="After Fix" colors={fixed} /><Chips label="Green-blind" colors={fixed.map(green)} /></>,
        caption: 'A red and a green that look alike to green-blind vision get flagged. Fix lightens the green until the two stand apart.',
      }
    }
    case 'printgamut': {
      const bright: Hex[] = ['#00E676', '#0066FF', '#FF00AA', '#7C4DFF'], cols = [...new Set(palette)].slice(0, 5)
      return {
        art: <><Chips label="Bright, on screen" colors={bright} /><Chips label="As printed" colors={bright.map(asPrinted)} />
          <Chips label="Yours, on screen" colors={cols} /><Chips label="As printed" colors={cols.map(asPrinted)} /></>,
        caption: 'Vivid screen colors and your palette, then as they would likely print on coated paper. An estimate, not a proof.', yours: true,
      }
    }
    default: return null
  }
}

export function TheoryFigure({ id }: { id: string }) {
  const palette = useStore(s => s.preview.colors)
  const preview = useStore(s => s.preview)
  const base = useStore(s => s.base)
  const fig = figure(id, palette, base, currentRoles(preview))
  if (!fig) return null
  return (
    <figure className="tf">
      <div className="tf-art" aria-hidden="true">{fig.art}</div>
      <figcaption>{fig.yours && <b>Your colors. </b>}{fig.caption}</figcaption>
    </figure>
  )
}
