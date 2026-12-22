import { parseMediaUrl } from '@patisco/shared'
import { API_BASE_URL } from './api'

/**
 * Endereço de exibição de uma foto. A API guarda e devolve o caminho interno (`/api/media/...`);
 * com `VITE_API_BASE_URL`, a foto está na origem da API, não na do site. O resto passa intacto.
 */
export const resolveMediaUrl = (url: string, baseUrl = API_BASE_URL) =>
  parseMediaUrl(url) ? `${baseUrl}${url}` : url
