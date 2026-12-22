import { createStored } from './stored'

/**
 * Lembra só que alguém entrou neste aparelho, para o link "Sou lojista" ir direto ao painel.
 * Não autoriza nada: quem decide é o cookie, conferido na API.
 */
export const merchantMark = createStored('patisco-lojista', (raw) => raw === '1')
