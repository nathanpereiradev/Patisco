import type { ReactNode } from 'react'
import { Sheet } from '../sheet'
import { buttonClass } from '../ui'

interface ConfirmSheetProps {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  cancelLabel: string
  busy?: boolean
  problem?: string | null
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmSheet({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel,
  busy = false,
  problem,
  onConfirm,
  onClose,
}: ConfirmSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex flex-col gap-2 md:flex-row-reverse">
          <button type="button" disabled={busy} className={`${buttonClass()} md:flex-1`} onClick={onConfirm}>
            {confirmLabel}
          </button>
          <button type="button" className={`${buttonClass('secondary')} md:flex-1`} onClick={onClose}>
            {cancelLabel}
          </button>
        </div>
      }
    >
      <div className="space-y-3 text-body">{children}</div>
      {problem && (
        <p role="alert" className="mt-3 text-label font-medium text-danger">
          {problem}
        </p>
      )}
    </Sheet>
  )
}
