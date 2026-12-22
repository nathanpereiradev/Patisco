import type { MerchantSession, MerchantStore } from '@patisco/shared'
import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { fetchSession, MerchantError } from './merchant-api'
import { merchantMark } from './merchant-mark'
import { clearProductDraft, keepProductDraftOf } from './product-draft'

export type SessionState = { status: 'active'; session: MerchantSession } | { status: 'expired' | 'signed_out' }

const SESSION_KEY = ['merchant', 'session'] as const

export const isSessionError = (error: unknown) => error instanceof MerchantError && error.code === 'unauthorized'

/** Sem sessão não é falha: é um estado, e o layout do painel leva para a entrada. */
export const sessionQuery = queryOptions({
  queryKey: SESSION_KEY,
  queryFn: async ({ signal }): Promise<SessionState> => {
    try {
      const session = await fetchSession(signal)
      merchantMark.set('1')
      return { status: 'active', session }
    } catch (error) {
      if (!isSessionError(error)) throw error
      const wasIn = merchantMark.get()
      merchantMark.set(null)
      return { status: wasIn ? 'expired' : 'signed_out' }
    }
  },
})

/** A marca do aparelho só entra quando o painel confirma a sessão em `/auth/me`. */
export function startMerchantSession(client: QueryClient, session: MerchantSession) {
  keepProductDraftOf(session.user.id)
  client.setQueryData<SessionState>(SESSION_KEY, { status: 'active', session })
}

/** Qualquer 401 do painel, ao ler ou ao salvar, vira sessão terminada: o layout vê e leva para a entrada. */
export function watchMerchantSession(client: QueryClient) {
  const check = (error: unknown) => {
    if (!isSessionError(error)) return
    merchantMark.set(null)
    client.setQueryData<SessionState>(SESSION_KEY, { status: 'expired' })
  }
  const stopQueries = client.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'error') check(event.action.error)
  })
  const stopMutations = client.getMutationCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'error') check(event.action.error)
  })
  return () => {
    stopQueries()
    stopMutations()
  }
}

/** Pedidos têm telefone e endereço de clientes: nada fica na memória depois de sair. */
export function forgetMerchantData(client: QueryClient) {
  client.removeQueries({ queryKey: ['merchant'] })
}

export function endMerchantSession() {
  merchantMark.set(null)
  clearProductDraft()
}

/** O cabeçalho do painel acompanha o que foi salvo na loja. */
export function syncSessionStore(client: QueryClient, store: MerchantStore) {
  client.setQueryData<SessionState>(SESSION_KEY, (state) =>
    state?.status === 'active'
      ? {
          ...state,
          session: {
            ...state.session,
            store: {
              id: store.id,
              slug: store.slug,
              name: store.name,
              status: store.status,
              is_open: store.is_open,
              logo_url: store.logo_url,
            },
          },
        }
      : state,
  )
}
