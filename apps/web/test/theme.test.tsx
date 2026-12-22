import { readFileSync } from 'node:fs'
import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { startTheme, themePreference } from '../src/lib/theme'
import { mockApi, renderApp } from './helpers'

const html = readFileSync('index.html', 'utf8')
const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? ''
const design = readFileSync('../../DESIGN.md', 'utf8').replaceAll('\r', '')
const root = document.documentElement

function firstPaint(systemDark = false) {
  document.head.innerHTML = '<meta name="theme-color" content="#FAF6F0">'
  delete root.dataset.theme
  vi.stubGlobal('matchMedia', () => ({ matches: systemDark }))
  new Function(script)()
  return { theme: root.dataset.theme, color: document.querySelector('meta')?.content }
}

afterEach(() => {
  themePreference.set(null)
})

describe('script do index.html, antes da primeira pintura', () => {
  it('usa o claro sem escolha salva, mesmo com o sistema escuro', () => {
    expect(firstPaint(true)).toEqual({ theme: 'light', color: '#FAF6F0' })
  })

  it.each([
    ['dark', false, 'dark', '#161210'],
    ['auto', false, 'auto', '#FAF6F0'],
    ['auto', true, 'auto', '#161210'],
    ['roxo', true, 'light', '#FAF6F0'],
  ])('salvo "%s", sistema escuro %s: tema %s e barra %s', (saved, systemDark, theme, color) => {
    localStorage.setItem('patisco-theme', saved)
    expect(firstPaint(systemDark)).toEqual({ theme, color })
  })

  it('fica no claro quando o localStorage é bloqueado', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    expect(firstPaint().theme).toBe('light')
  })
})

describe('troca de tema', () => {
  it('aplica, salva e mantém a escolha', async () => {
    mockApi()
    startTheme()
    const { user } = renderApp()
    expect(root.dataset.theme).toBe('light')

    await user.click(screen.getByRole('radio', { name: 'Escuro', hidden: true }))
    expect(root.dataset.theme).toBe('dark')
    expect(localStorage.getItem('patisco-theme')).toBe('dark')
    expect(screen.getByRole('button', { name: 'Tema: Escuro' })).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Automático', hidden: true }))
    expect(root.dataset.theme).toBe('auto')
    expect(localStorage.getItem('patisco-theme')).toBe('auto')
  })

  it('acompanha a mudança feita em outra aba', () => {
    localStorage.setItem('patisco-theme', 'dark')
    window.dispatchEvent(new StorageEvent('storage', { key: 'patisco-theme' }))
    expect(root.dataset.theme).toBe('dark')
  })
})

it('os tokens do app são os do DESIGN.md', () => {
  const tokens = readFileSync('src/styles/tokens.css', 'utf8').replaceAll('\r', '')
  const documented = /### Tokens CSS[\s\S]*?```css\n([\s\S]*?)```/.exec(design)?.[1] ?? ''
  expect(documented).toContain('--bg: #FAF6F0')
  expect(tokens).toContain(documented.trim())
})
