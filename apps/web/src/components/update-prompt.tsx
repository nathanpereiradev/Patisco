import { useRegisterSW } from 'virtual:pwa-register/react'
import { buttonClass } from './ui'

/** Versão nova instalada: a pessoa escolhe quando recarregar. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  if (!needRefresh) return null
  return (
    <div
      role="status"
      className="notice fixed inset-x-4 z-10 mx-auto flex max-w-md items-center justify-between gap-4 rounded-lg border border-line bg-surface px-4 py-1 text-label shadow-(--shadow-float)"
    >
      Há uma versão nova do Patisco.
      <button type="button" className={buttonClass('text')} onClick={() => void updateServiceWorker(true)}>
        Atualizar
      </button>
    </div>
  )
}
