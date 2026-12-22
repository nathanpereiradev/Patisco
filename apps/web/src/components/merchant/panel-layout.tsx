import { BookOpenTextIcon } from '@phosphor-icons/react/dist/csr/BookOpenText'
import { InfoIcon } from '@phosphor-icons/react/dist/csr/Info'
import { ReceiptIcon } from '@phosphor-icons/react/dist/csr/Receipt'
import { SignOutIcon } from '@phosphor-icons/react/dist/csr/SignOut'
import { StorefrontIcon } from '@phosphor-icons/react/dist/csr/Storefront'
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut'
import type { MerchantSession, StoreStatus } from '@patisco/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import type { AuthState } from '../../lib/auth-state'
import { logout } from '../../lib/merchant-api'
import { describeFailure } from '../../lib/merchant-errors'
import { endMerchantSession, sessionQuery, watchMerchantSession } from '../../lib/merchant-session'
import { hasUnsavedChanges } from '../../lib/use-leave-guard'
import { useFocusOnNavigate } from '../../lib/use-focus-on-navigate'
import { Logo } from '../logo'
import { PanelFallback } from '../panel-fallback'
import { ErrorMessage } from '../states'
import { ThemeMenu } from '../theme-menu'
import { ConfirmSheet } from './confirm-sheet'
import { NoticeProvider } from './notice'
import { useNotify } from './notice-context'
import { OpenToggle } from './open-toggle'

const links = [
  { to: '/painel', label: 'Pedidos', Icon: ReceiptIcon, end: true },
  { to: '/painel/cardapio', label: 'Cardápio', Icon: BookOpenTextIcon, end: false },
  { to: '/painel/loja', label: 'Minha loja', Icon: StorefrontIcon, end: false },
]

/** Só mostra a tela privada depois que a API confirma a sessão. */
export function PanelLayout() {
  const client = useQueryClient()
  const { pathname, search } = useLocation()
  const query = useQuery(sessionQuery)

  useEffect(() => watchMerchantSession(client), [client])

  if (query.data?.status === 'active') {
    return (
      <NoticeProvider>
        <Panel session={query.data.session} />
      </NoticeProvider>
    )
  }
  if (query.data) {
    const state: AuthState = { reason: query.data.status, from: `${pathname}${search}` }
    return <Navigate to="/entrar" state={state} replace />
  }
  if (query.isError) {
    return (
      <main className="mx-auto max-w-[1120px] px-4 pt-4 md:px-6">
        <ErrorMessage error={query.error} what="O painel não respondeu" onRetry={() => void query.refetch()} />
      </main>
    )
  }
  return <PanelFallback />
}

function Panel({ session }: { session: MerchantSession }) {
  const { store } = session
  const { pathname } = useLocation()
  const mainRef = useFocusOnNavigate()
  // No formulário de produto, a navegação só disputaria espaço com o teclado e com o botão de salvar.
  const focused = pathname.startsWith('/painel/cardapio/')

  return (
    <>
      <a
        href="#conteudo"
        className="fixed top-2 left-2 z-20 -translate-y-20 rounded-md bg-ink px-4 py-3 text-label font-medium text-bg focus:translate-y-0"
      >
        Pular para o conteúdo
      </a>
      <div className="mx-auto max-w-[1120px] md:grid md:grid-cols-[216px_minmax(0,1fr)] md:gap-10 md:px-6">
        {/* No celular, `contents` deixa a barra de cima presa à página inteira, e não ao cabeçalho. */}
        <header className="contents md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-r md:border-line md:py-6 md:pr-6">
          <div className="sticky top-0 z-10 flex h-15 items-center gap-1 border-b border-line bg-bg px-4 md:contents">
            <Link to="/painel" className="mr-auto shrink-0 rounded-sm py-2 md:mr-0 md:self-start">
              <Logo alt="Patisco, painel da loja" />
            </Link>
            <PanelTools session={session} />
          </div>
          <div
            className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pt-3 md:mt-6 md:block md:px-0 md:pt-0 ${focused ? 'max-md:hidden' : ''}`}
          >
            <p className="min-w-0 text-title font-semibold">{store.name}</p>
            <div className="md:mt-1">
              <OpenToggle open={store.is_open} />
            </div>
          </div>
          <nav
            aria-label="Painel"
            className={`fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:static md:mt-6 md:block md:border-0 md:pb-0 ${focused ? 'hidden' : ''}`}
          >
            <ul className="grid grid-cols-3 md:-mx-3 md:block md:space-y-1">
              {links.map(({ to, label, Icon, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    className="flex h-14 flex-col items-center justify-center gap-0.5 text-caption font-medium text-muted aria-[current=page]:text-ink md:h-11 md:flex-row md:justify-start md:gap-3 md:rounded-md md:px-3 md:text-label md:hover:text-ink md:aria-[current=page]:bg-surface-2"
                  >
                    {({ isActive }) => (
                      <>
                        <Icon size={24} weight={isActive ? 'fill' : 'regular'} aria-hidden="true" />
                        {label}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </header>
        <main
          ref={mainRef}
          id="conteudo"
          tabIndex={-1}
          className={`min-w-0 px-4 pt-4 md:px-0 md:pt-6 md:pb-16 ${focused ? '' : 'pb-[calc(88px+env(safe-area-inset-bottom))]'}`}
        >
          <StatusBanner status={store.status} />
          <Outlet context={session} />
        </main>
      </div>
      <ScrollRestoration />
    </>
  )
}

const toolClass =
  'pressable inline-flex size-11 items-center justify-center gap-3 rounded-md text-label font-medium text-ink hover:bg-surface-2 md:-mx-3 md:h-11 md:w-full md:justify-start md:px-3 md:box-content'

function PanelTools({ session }: { session: MerchantSession }) {
  const { store } = session
  const navigate = useNavigate()
  const notify = useNotify()
  const [asking, setAsking] = useState(false)
  const leave = useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      endMerchantSession()
      const state: AuthState = { reason: 'logout' }
      await navigate('/entrar', { replace: true, state })
    },
    onError: (error) => {
      setAsking(false)
      notify(`Você continua dentro do painel. ${describeFailure(error)}`)
    },
  })

  return (
    <div className="panel-tools flex items-center md:order-last md:mt-auto md:flex-col md:items-stretch">
      {store.status === 'approved' && (
        <a href={`/${store.slug}`} target="_blank" rel="noopener noreferrer" className={toolClass}>
          <ArrowSquareOutIcon size={24} aria-hidden="true" />
          <span className="sr-only md:not-sr-only">Ver vitrine</span>
        </a>
      )}
      <button
        type="button"
        className={toolClass}
        aria-disabled={leave.isPending}
        onClick={() => {
          if (hasUnsavedChanges()) setAsking(true)
          else if (!leave.isPending) leave.mutate()
        }}
      >
        <SignOutIcon size={24} aria-hidden="true" />
        <span className="sr-only md:not-sr-only">Sair</span>
      </button>
      <div className="md:-ml-2.5">
        <ThemeMenu />
      </div>
      <ConfirmSheet
        open={asking}
        title="Sair sem salvar?"
        confirmLabel="Sair e descartar"
        cancelLabel="Continuar editando"
        busy={leave.isPending}
        onConfirm={() => {
          leave.mutate()
        }}
        onClose={() => {
          setAsking(false)
        }}
      >
        <p>O que você mudou nesta tela ainda não foi salvo.</p>
      </ConfirmSheet>
    </div>
  )
}

const banners: Partial<Record<StoreStatus, string>> = {
  pending:
    'Sua loja ainda aguarda aprovação para aparecer na vitrine pública, mas você já pode montar o cardápio e testar tudo.',
  paused: 'Sua loja está pausada e não aparece na vitrine pública. O cardápio e os pedidos continuam aqui.',
}

function StatusBanner({ status }: { status: StoreStatus }) {
  const text = banners[status]
  if (!text) return null
  return (
    <p className="mb-5 flex gap-3 rounded-md border border-line-strong bg-surface-2 p-3.5 text-label font-medium">
      <InfoIcon size={20} aria-hidden="true" className="mt-px shrink-0" />
      {text}
    </p>
  )
}
