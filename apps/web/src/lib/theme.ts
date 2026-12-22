import { createStored } from './stored'

export const themes = ['light', 'dark', 'auto'] as const
export type Theme = (typeof themes)[number]

const parseTheme = (raw: string | null): Theme => (raw === 'dark' || raw === 'auto' ? raw : 'light')

/** Mesma regra do script do index.html, que roda antes da primeira pintura. */
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  syncThemeColor()
}

/** A barra do navegador acompanha o `--bg` em uso. */
function syncThemeColor() {
  const background = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
  if (background) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background)
}

export const themePreference = createStored('patisco-theme', parseTheme, applyTheme)

export function startTheme() {
  applyTheme(themePreference.get())
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncThemeColor)
}
