const format = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 })

/** Digita-se da direita para a esquerda, como em maquininha: `1250` vira `12,50`. */
export function parseMoney(text: string): number | null {
  const digits = text.replace(/\D/g, '').slice(0, 9)
  return digits === '' ? null : Number(digits)
}

export const moneyInput = (cents: number | null) => (cents === null ? '' : format.format(cents / 100))
