import type { RouteObject } from 'react-router'
import { Layout } from './components/layout'
import { HomePage } from './pages/home'
import { CrashPage, NotFoundPage } from './pages/not-found'
import { OffersPage } from './pages/offers'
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
      { path: '/:slug', element: <StorePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
