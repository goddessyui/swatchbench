/* Starter palettes for Home: hand-picked, then held to the app's own standards by a test
   (starters.test.ts): no colors that merge for color-blind viewers, brand, website, and print
   palettes that pass every contrast check in Mockups (light theme), print palettes that print, and
   nothing scored below Neutral. The order matters: Mockups gives the first color the primary role
   and the second the secondary one. */
import type { Hex } from './color'

export type StarterGroup = 'Brands' | 'Illustration' | 'Websites' | 'Print'
export const STARTER_GROUPS: StarterGroup[] = ['Brands', 'Illustration', 'Websites', 'Print']

export const STARTERS: { name: string; group: StarterGroup; colors: Hex[]; note: string }[] = [
  { name: 'Clinic', group: 'Brands', colors: ['#1F6F8B', '#2D5D4F', '#F2E8DA', '#99C1B9'], note: 'Calm and trustworthy, for health and wellness.' },
  { name: 'Bakery', group: 'Brands', colors: ['#B5452C', '#3F6E6E', '#F2D0A4', '#2E2A26'], note: 'Warm and inviting, for food and hospitality.' },
  { name: 'Studio', group: 'Brands', colors: ['#2B2D6E', '#4F7D6B', '#F4F1DE', '#E07A5F'], note: 'Confident with a friendly accent, for creative services.' },
  { name: 'Law office', group: 'Brands', colors: ['#1C2A44', '#5B6B7F', '#ECE8E1', '#A8894F'], note: 'Quiet and established, for finance and law.' },
  { name: 'Golden hour', group: 'Illustration', colors: ['#3D405B', '#5E8079', '#F6BD60', '#E8746E', '#F7EDE2'], note: 'Warm evening light with cool shadows.' },
  { name: 'Moonlit lake', group: 'Illustration', colors: ['#1B3A5B', '#4F6D8F', '#9DB4CC', '#E8E6DC', '#0D1B2A'], note: 'Night blues from deep to pale, for paintings led by value.' },
  { name: 'Forest floor', group: 'Illustration', colors: ['#606C38', '#283618', '#DDA15E', '#C98A4B', '#FEFAE0'], note: 'Mossy greens and ochres.' },
  { name: 'Tide pool', group: 'Illustration', colors: ['#0F4C5C', '#3F7F78', '#F2CC8F', '#E07A5F', '#F7F3E9'], note: 'Sea greens with sand and coral.' },
  { name: 'Calm product', group: 'Websites', colors: ['#2F5DA8', '#9A5B0F', '#7FA7D6'], note: 'A clear blue, with amber for calls to action.' },
  { name: 'Editorial', group: 'Websites', colors: ['#7A2E3A', '#2F4858', '#C9A96E'], note: 'Wine and slate, for magazines and long reads.' },
  { name: 'Fresh shop', group: 'Websites', colors: ['#2E7D5B', '#33415C', '#F4D58D'], note: 'Green and butter yellow, for stores and food.' },
  { name: 'Letterpress', group: 'Print', colors: ['#2B4162', '#6E8B74', '#E8D7C1', '#B23A48'], note: 'Inky blue and red on cream.' },
  { name: 'Kraft', group: 'Print', colors: ['#A23E2B', '#2E4E5E', '#D9C5A0', '#8C6A4F'], note: 'Brown-paper tones for packaging and labels.' },
  { name: 'Museum', group: 'Print', colors: ['#3C3B6E', '#7E5A6B', '#E6DED1', '#C47F3B'], note: 'Deep and muted, for posters and catalogs.' },
]
