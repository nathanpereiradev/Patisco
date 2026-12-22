import { HouseIcon } from '@phosphor-icons/react/dist/csr/House'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { TagIcon } from '@phosphor-icons/react/dist/csr/Tag'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { useCart } from '../lib/cart'
import { merchantMark } from '../lib/merchant-mark'
import { useFocusOnNavigate } from '../lib/use-focus-on-navigate'
import { CartBar, CartButton } from './cart-bar'
import { CartDrawer } from './cart-drawer'
import { CartProvider } from './cart-provider'
import { Logo } from './logo'
import { PlacePicker } from './place-picker'
import { ProductSheet } from './product-sheet'
import { ThemeMenu } from './theme-menu'

const links = [
  { to: '/', label: 'Início', Icon: HouseIcon },
  { to: '/ofertas', label: 'Ofertas', Icon: TagIcon },
  { to: '/buscar', label: 'Buscar', Icon: MagnifyingGlassIcon },
]

export function Layout() {
  const { pathname } = useLocation()
  const mainRef = useFocusOnNavigate()
  const isMerchant = merchantMark.use()
  const hasCart = useCart() !== null
  // No formulário, a navegação e a barra só disputariam espaço com o teclado.
  const focused = pathname === '/checkout'

  return (
    <CartProvider>
      <a
        href="#conteudo"
        className="fixed top-2 left-2 z-20 -translate-y-20 rounded-md bg-ink px-4 py-3 text-label font-medium text-bg focus:translate-y-0"
      >
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-10 border-b border-line bg-bg">
        <div className="mx-auto flex h-15 max-w-[1120px] items-center gap-2 px-4 md:gap-6 md:px-6">
          <Link to="/" className="shrink-0 rounded-sm py-2">
            <Logo alt="Patisco, início" />
          </Link>
          <nav aria-label="Principal" className="hidden md:block">
            <ul className="flex gap-1">
              {links.map(({ to, label }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className="inline-flex h-11 items-center rounded-md px-3 text-label font-medium text-muted decoration-2 underline-offset-8 hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline"
                  >
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-1">
            <PlacePicker />
            <ThemeMenu />
            <CartButton />
          </div>
        </div>
      </header>

      <main
        ref={mainRef}
        id="conteudo"
        tabIndex={-1}
        className={`mx-auto max-w-[1120px] px-4 pt-4 md:px-6 md:pt-8 ${
          // A altura mínima deixa o rodapé fora da primeira tela: o conteúdo que chega não o empurra à vista.
          focused ? 'pb-[calc(24px+env(safe-area-inset-bottom))] md:pb-16' : 'min-h-[calc(100dvh-60px)] pb-10 md:pb-16'
        }`}
      >
        <Outlet />
      </main>

      {!focused && (
        <footer
          className={`border-t border-line md:pb-0 ${
            hasCart ? 'pb-[calc(140px+env(safe-area-inset-bottom))]' : 'pb-[calc(56px+env(safe-area-inset-bottom))]'
          }`}
        >
          <p className="mx-auto flex min-h-16 max-w-[1120px] flex-wrap items-center gap-x-2 px-4 text-label text-muted md:px-6">
            Vende comida para pets?
            <Link
              to={isMerchant ? '/painel' : '/entrar'}
              className="inline-flex min-h-11 items-center font-medium text-ink underline decoration-1 underline-offset-4"
            >
              Sou lojista
            </Link>
          </p>
        </footer>
      )}
      {!focused && <CartBar />}
      <nav
        aria-label="Principal"
        className={`fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:hidden ${focused ? 'hidden' : ''}`}
      >
        <ul className="grid grid-cols-3">
          {links.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className="flex h-14 flex-col items-center justify-center gap-0.5 text-caption font-medium text-muted aria-[current=page]:text-ink"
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

      <ProductSheet />
      <CartDrawer />
      <ScrollRestoration />
    </CartProvider>
  )
}
