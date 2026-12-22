/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

interface ImportMetaEnv {
  /** Origem da API, sem barra no fim. Vazia usa a mesma origem do site. */
  readonly VITE_API_BASE_URL?: string
}
