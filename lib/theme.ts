/**
 * Colour themes (Appearance settings).
 *
 * Each theme is a full token set in `app/globals.css`, selected by
 * `data-theme` on <html> (set server-side from `settings.theme` in the
 * root layout, flipped optimistically by the Appearance form):
 * - "main" colours (canvas/surface/ink) carry the page,
 * - the "pop" colour is `--primary` — buttons, links, the Activate
 *   switch, active nav, focus rings, chart series 1.
 * Status colours (rose/emerald/amber) stay semantic in every theme.
 * The email/PDF are fixed-brand and deliberately not themed.
 */
export const THEME_IDS = ["butter", "bottle", "indigo"] as const

export type ThemeId = (typeof THEME_IDS)[number]

export const DEFAULT_THEME: ThemeId = "butter"

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEME_IDS as readonly string[]).includes(value)
}

export type ThemePreview = {
  canvas: string
  paper: string
  ink: string
  soft: string
  pop: string
  popForeground: string
}

export type AppTheme = {
  id: ThemeId
  name: string
  story: string
  popName: string
  preview: ThemePreview
}

export const THEMES: AppTheme[] = [
  {
    id: "butter",
    name: "Butter & Roast",
    story: "Warm butter canvas with deep roast-brown ink.",
    popName: "Morello",
    preview: {
      canvas: "#f6ead1",
      paper: "#fff9ec",
      ink: "#2e1b0e",
      soft: "#f0dfb8",
      pop: "#711c2b",
      popForeground: "#fff6e8",
    },
  },
  {
    id: "bottle",
    name: "Bottle & Bone",
    story: "Bone paper with deep bottle-green ink.",
    popName: "Vermillion",
    preview: {
      canvas: "#efe8d8",
      paper: "#f8f4ea",
      ink: "#17352a",
      soft: "#dfe8d8",
      pop: "#c42a14",
      popForeground: "#fff7ed",
    },
  },
  {
    id: "indigo",
    name: "Indigo & Celadon",
    story: "Pale celadon canvas with midnight indigo ink.",
    popName: "Gold",
    preview: {
      canvas: "#e9f1e2",
      paper: "#f7faf1",
      ink: "#1e2547",
      soft: "#dde8d5",
      pop: "#8a6408",
      popForeground: "#fff9ea",
    },
  },
]

export function themeById(id: ThemeId): AppTheme {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0]
}
