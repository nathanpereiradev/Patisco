import { categorySlugs } from '@patisco/shared'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Esqueleto que só valida o workspace. A vitrine entra na próxima entrega.
function App() {
  return (
    <main>
      <h1>Patisco</h1>
      <p>A vitrine está em construção, com {categorySlugs.length} categorias a caminho.</p>
    </main>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Elemento #root não encontrado.')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
