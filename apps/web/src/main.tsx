import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { UpdatePrompt } from './components/update-prompt'
import { trackInput } from './lib/input'
import { createQueryClient } from './lib/queries'
import { startTheme } from './lib/theme'
import { routes } from './routes'
import './styles/index.css'

startTheme()
trackInput()

const root = document.getElementById('root')
if (!root) throw new Error('Elemento #root não encontrado.')

const queryClient = createQueryClient()
const router = createBrowserRouter(routes)

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <UpdatePrompt />
    </QueryClientProvider>
  </StrictMode>,
)
