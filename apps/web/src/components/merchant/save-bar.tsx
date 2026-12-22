import { buttonClass } from '../ui'

interface SaveBarProps {
  label: string
  saving: boolean
  /** Motivo de não dar para salvar agora, ou nulo. */
  block: string | null
  problem: string | null
  /** Com a navegação inferior na tela, a barra fica acima dela. */
  aboveNav?: boolean
}

/** Salvar sempre à mão, com o motivo escrito quando não dá. */
export function SaveBar({ label, saving, block, problem, aboveNav = false }: SaveBarProps) {
  return (
    <div
      className={`sticky z-[5] -mx-4 mt-8 border-t border-line bg-bg px-4 py-3 md:bottom-0 md:mx-0 md:px-0 ${
        aboveNav
          ? 'bottom-[calc(56px+env(safe-area-inset-bottom))]'
          : 'bottom-0 pb-[max(12px,env(safe-area-inset-bottom))]'
      }`}
    >
      {problem && (
        <p role="alert" className="mb-2 text-label font-medium text-danger">
          {problem}
        </p>
      )}
      <div className="flex items-center gap-4">
        <button type="submit" disabled={block !== null || saving} className={`${buttonClass()} min-w-44 shrink-0`}>
          {saving ? 'Salvando…' : label}
        </button>
        <p role="status" className="min-w-0 text-label text-muted">
          {block}
        </p>
      </div>
    </div>
  )
}
