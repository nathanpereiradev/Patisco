import type { RouteObject } from 'react-router'
import { Layout } from './components/layout'
import { CheckoutPage } from './pages/checkout'
import { HomePage } from './pages/home'
import { CrashPage, NotFoundPage } from './pages/not-found'
import { OffersPage } from './pages/offers'
import { OrderConfirmationPage } from './pages/order-confirmation'
import { SearchPage } from './pages/search'
import { StorePage } from './pages/store'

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
]
