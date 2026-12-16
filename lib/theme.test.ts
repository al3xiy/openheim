import { describe, expect, it } from "vitest"
import { DEFAULT_THEME, THEME_IDS, THEMES, isThemeId, themeById } from "./theme"

describe("themes", () => {
  it("defines exactly the three requested themes", () => {
    expect(THEME_IDS).toEqual(["butter", "bottle", "indigo"])
    expect(THEMES.map((theme) => theme.id)).toEqual(["butter", "bottle", "indigo"])
    expect(THEMES.map((theme) => theme.name)).toEqual(["Butter & Roast", "Bottle & Bone", "Indigo & Celadon"])
    expect(THEMES.map((theme) => theme.popName)).toEqual(["Morello", "Vermillion", "Gold"])
  })

  it("defaults to the first theme and accepts only known ids", () => {
    expect(DEFAULT_THEME).toBe("butter")
    expect(isThemeId("bottle")).toBe(true)
    expect(isThemeId("indigo")).toBe(true)
    expect(isThemeId("blue")).toBe(false)
    expect(isThemeId(null)).toBe(false)
    expect(isThemeId(undefined)).toBe(false)
  })

  it("every theme carries a full preview palette and resolves by id", () => {
    for (const theme of THEMES) {
      expect(themeById(theme.id)).toBe(theme)
      for (const hex of Object.values(theme.preview)) {
        expect(hex).toMatch(/^#[0-9a-f]{6}$/)
      }
    }
  })
})
