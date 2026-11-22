/* Neutrals: the background, surface, text, and muted text a palette sits on. "Tinted" is
   uiPalette's own (the primary hue at fixed lightness levels). The others swap in common
   alternatives to pure white and black: Pantone's 2026 Color of the Year Cloud Dancer
   (PANTONE 11-4201; #F0EEE9 is a third-party conversion), Tailwind's Stone, Zinc, Slate,
   and Neutral steps, and Material Design's dark surface. Each set passes 7:1 for text on its
   background and 4.5:1 for every other text pair (neutrals.test.ts). */
import type { Hex } from './color';
import type { Roles } from './theory';

export type NeutralsId = 'tinted' | 'warm' | 'neutral' | 'cool' | 'pure';
type NeutralRole = 'bg' | 'surface' | 'text' | 'muted';
type NeutralSet = Record<NeutralRole, Hex>;

export interface Neutrals {
  id: NeutralsId;
  label: string;
  light?: NeutralSet;
  dark?: NeutralSet;
}

export const NEUTRALS: Neutrals[] = [
  { id: 'tinted', label: 'Tinted with the primary' },
  { id: 'warm', label: 'Warm',
    light: { bg: '#F0EEE9', surface: '#E7E5E4', text: '#292524', muted: '#57534E' },
    dark: { bg: '#0C0A09', surface: '#1C1917', text: '#F5F5F4', muted: '#A8A29E' } },
  { id: 'neutral', label: 'Neutral',
    light: { bg: '#FAFAFA', surface: '#F4F4F5', text: '#18181B', muted: '#52525B' },
    dark: { bg: '#121212', surface: '#1E1E1E', text: '#EDEDED', muted: '#A1A1AA' } },
  { id: 'cool', label: 'Cool',
    light: { bg: '#F8FAFC', surface: '#F1F5F9', text: '#0F172A', muted: '#475569' },
    dark: { bg: '#020617', surface: '#0F172A', text: '#E2E8F0', muted: '#94A3B8' } },
  { id: 'pure', label: 'Pure white and black',
    light: { bg: '#FFFFFF', surface: '#F5F5F5', text: '#000000', muted: '#525252' },
    dark: { bg: '#000000', surface: '#171717', text: '#FFFFFF', muted: '#A3A3A3' } },
];

const NAMES: Record<Hex, string> = {
  '#F0EEE9': 'Cloud Dancer', '#E7E5E4': 'Stone 200', '#292524': 'Stone 800', '#57534E': 'Stone 600',
  '#0C0A09': 'Stone 950', '#1C1917': 'Stone 900', '#F5F5F4': 'Stone 100', '#A8A29E': 'Stone 400',
  '#FAFAFA': 'Zinc 50', '#F4F4F5': 'Zinc 100', '#18181B': 'Zinc 900', '#52525B': 'Zinc 600',
  '#121212': 'Material dark', '#1E1E1E': 'Material surface', '#EDEDED': 'Soft white', '#A1A1AA': 'Zinc 400',
  '#F8FAFC': 'Slate 50', '#F1F5F9': 'Slate 100', '#0F172A': 'Slate 900', '#475569': 'Slate 600',
  '#020617': 'Slate 950', '#E2E8F0': 'Slate 200', '#94A3B8': 'Slate 400',
  '#FFFFFF': 'White', '#F5F5F5': 'Neutral 100', '#000000': 'Black', '#525252': 'Neutral 600',
  '#171717': 'Neutral 900', '#A3A3A3': 'Neutral 400',
};

/** The name of a preset neutral color, for labels. */
export const neutralName = (hex: Hex): string | undefined => NAMES[hex.toUpperCase()];

const setFor = (id: NeutralsId, dark: boolean) => {
  const n = NEUTRALS.find(x => x.id === id);
  return dark ? n?.dark : n?.light;
};

/** Roles with the chosen neutrals in place of the tinted background, surface, and text. */
export function applyNeutrals(roles: Roles, id: NeutralsId, dark: boolean): Roles {
  const set = setFor(id, dark);
  return set ? { ...roles, ...set } : roles;
}

/** Every preset's value for one role and theme, for the role menus. */
export function neutralOptions(role: keyof Roles, dark: boolean): Hex[] {
  const out = NEUTRALS.map(n => (dark ? n.dark : n.light)?.[role as NeutralRole]).filter((h): h is Hex => !!h);
  return [...new Set(out)];
}
