import type { useBlocker } from 'react-router'
import { ConfirmSheet } from './confirm-sheet'

interface LeaveSheetProps {
  blocker: ReturnType<typeof useBlocker>
  onDiscard?: () => void
}

export function LeaveSheet({ blocker, onDiscard }: LeaveSheetProps) {
  return (
    <ConfirmSheet
      open={blocker.state === 'blocked'}
      title="Sair sem salvar?"
      confirmLabel="Descartar alterações"
      cancelLabel="Continuar editando"
      onConfirm={() => {
        onDiscard?.()
        blocker.proceed?.()
      }}
      onClose={() => {
        blocker.reset?.()
      }}
    >
      <p>O que você mudou nesta tela ainda não foi salvo.</p>
    </ConfirmSheet>
  )
}
