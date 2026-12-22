import { useMutation, useQueryClient } from '@tanstack/react-query'
import { updateStore } from '../../lib/merchant-api'
import { describeFailure } from '../../lib/merchant-errors'
import { storeSaved } from '../../lib/merchant-queries'
import { useNotify } from './notice-context'
import { SwitchTrack } from './switch'

/** Vale na hora: não espera o botão de salvar da tela da loja. */
export function OpenToggle({ open }: { open: boolean }) {
  const client = useQueryClient()
  const notify = useNotify()
  const save = useMutation({
    mutationFn: (is_open: boolean) => updateStore({ is_open }),
    onSuccess: (store) => {
      storeSaved(client, store)
      notify(store.is_open ? 'Loja aberta: os pedidos já podem entrar.' : 'Loja fechada: novos pedidos ficam bloqueados.')
    },
    onError: (error) => {
      notify(describeFailure(error))
    },
  })
  return (
    <button
      type="button"
      role="switch"
      aria-checked={open}
      aria-disabled={save.isPending}
      onClick={() => {
        if (!save.isPending) save.mutate(!open)
      }}
      className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-sm text-label font-medium"
    >
      <SwitchTrack on={open} />
      <span className="min-w-22 text-left">{open ? 'Loja aberta' : 'Loja fechada'}</span>
    </button>
  )
}
