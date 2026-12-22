/** Marca se a última ação veio do teclado, porque ação por teclado não anima (DESIGN.md). */
export function trackInput() {
  const mark = (kind: 'keyboard' | 'pointer') => () => {
    document.documentElement.dataset.input = kind
  }
  window.addEventListener('keydown', mark('keyboard'), { capture: true })
  window.addEventListener('pointerdown', mark('pointer'), { capture: true })
}
