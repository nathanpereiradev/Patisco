import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { setCart } from '../src/lib/cart'
import { clearCheckoutDraft } from '../src/lib/checkout-draft'
import { clearLastOrder } from '../src/lib/last-order'
import { endMerchantSession } from '../src/lib/merchant-session'

// O jsdom não faz layout, então não tem matchMedia nem rolagem.
beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
  vi.stubGlobal('scrollTo', vi.fn())
  Element.prototype.scrollIntoView = vi.fn()
})

// Só o que o app usa do <dialog>, quando o jsdom não trouxer.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
}

afterEach(() => {
  cleanup()
  // O que vive em memória no app não pode passar de um teste para o outro.
  setCart(null)
  clearCheckoutDraft()
  clearLastOrder()
  endMerchantSession()
  localStorage.clear()
})
