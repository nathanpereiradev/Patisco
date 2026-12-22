import { Navigate, type RouteObject } from 'react-router'
import { Layout } from './components/layout'
import { PanelFallback } from './components/panel-fallback'
import { CheckoutPage } from './pages/checkout'
import { HomePage } from './pages/home'
import { CrashPage, NotFoundPage } from './pages/not-found'
import { OffersPage } from './pages/offers'
import { OrderConfirmationPage } from './pages/order-confirmation'
import { SearchPage } from './pages/search'
import { StorePage } from './pages/store'

type MerchantPages = typeof import('./pages/merchant')

/** Entrada e painel vêm em um arquivo à parte: as telas de quem vende não pesam na abertura da vitrine. */
const merchantPage = (name: keyof MerchantPages) => async () => ({
  Component: (await import('./pages/merchant'))[name],
})

/**
 * A loja fica na raiz (`patisco.com.br/rabo-de-nuvem`) para caber na bio e no QR Code.
 * Rota estática sempre vence `:slug`; ao criar uma tela nova, reservar o nome em
 * `reservedStoreSlugs`, no @patisco/shared.
 */
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <CrashPage />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/ofertas', element: <OffersPage /> },
      { path: '/buscar', element: <SearchPage /> },
      { path: '/checkout', element: <CheckoutPage /> },
      { path: '/checkout/confirmacao', element: <OrderConfirmationPage /> },
      { path: '/:slug', element: <StorePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/entrar',
    lazy: merchantPage('AuthLayout'),
    HydrateFallback: PanelFallback,
    errorElement: <CrashPage />,
    children: [
      { index: true, lazy: merchantPage('LoginPage') },
      { path: 'cadastro', lazy: merchantPage('RegisterPage') },
    ],
  },
  {
    path: '/painel',
    lazy: merchantPage('PanelLayout'),
    HydrateFallback: PanelFallback,
    errorElement: <CrashPage />,
    children: [
      { index: true, lazy: merchantPage('OrdersPage') },
      { path: 'pedidos', element: <Navigate to="/painel" replace /> },
      { path: 'cardapio', lazy: merchantPage('MenuPage') },
      { path: 'cardapio/novo', lazy: merchantPage('NewProductPage') },
      { path: 'cardapio/:id', lazy: merchantPage('EditProductPage') },
      { path: 'loja', lazy: merchantPage('StoreSettingsPage') },
      { path: '*', lazy: merchantPage('PanelNotFoundPage') },
    ],
  },
]
