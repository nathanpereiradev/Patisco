import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Logo } from '../../components/logo'
import { ThemeMenu } from '../../components/theme-menu'
import { CakeIcon } from '../../icons'
import { readAuthState } from '../../lib/auth-state'
import { merchantMark } from '../../lib/merchant-mark'
import { forgetMerchantData } from '../../lib/merchant-session'
import { useFocusOnNavigate } from '../../lib/use-focus-on-navigate'

const tabs = [
  { to: '/entrar', label: 'Entrar' },
  { to: '/entrar/cadastro', label: 'Cadastrar minha loja' },
]

export function AuthLayout() {
  const client = useQueryClient()
  const location = useLocation()
  const mainRef = useFocusOnNavigate()
  const isMerchant = merchantMark.use()

  // Quem saiu ou perdeu a sessão não deixa pedidos de clientes na memória do navegador.
  useEffect(() => {
    if (!isMerchant) forgetMerchantData(client)
  }, [client, isMerchant])

  // Já entrou neste aparelho: o painel confere a sessão e, se ela acabou, volta para cá com o aviso.
  if (isMerchant) return <Navigate to={readAuthState(location.state).from} replace />

  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex h-15 max-w-[1120px] items-center justify-between px-4 md:px-6">
          <Link to="/" className="rounded-sm py-2">
            <Logo alt="Patisco, ir para a vitrine" />
          </Link>
          <ThemeMenu />
        </div>
      </header>
      <div className="mx-auto grid max-w-[1120px] items-start gap-12 px-4 pt-6 pb-16 md:grid-cols-[minmax(0,1fr)_minmax(0,400px)] md:px-6 md:pt-10">
        <main ref={mainRef} tabIndex={-1} className="w-full max-w-lg min-w-0">
          <nav aria-label="Acesso da loja" className="mb-6 border-b border-line">
            <ul className="flex gap-6">
              {tabs.map(({ to, label }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end
                    state={location.state}
                    className="-mb-px inline-flex h-12 items-center border-b-2 border-transparent text-label font-medium text-muted hover:text-ink aria-[current=page]:border-ink aria-[current=page]:text-ink"
                  >
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <Outlet />
        </main>
        <aside className="on-honey relative hidden min-h-130 overflow-hidden rounded-lg bg-honey p-8 text-on-honey md:block">
          <p className="font-display text-headline font-bold">
            Cardápio, pedidos e um QR Code para o balcão, no mesmo lugar.
          </p>
          <p className="mt-3 text-body">O cliente monta a encomenda, e ela chega com data, sabor e nome do pet.</p>
          <CakeIcon size="100%" className="absolute right-[-12%] bottom-[-14%] h-auto w-[104%]" />
        </aside>
      </div>
      <ScrollRestoration />
    </>
  )
}
