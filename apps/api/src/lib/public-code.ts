/** 32 símbolos, sem 0, O, 1 e I: cada byte sorteado cai em um deles sem favorecer nenhum. */
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export function generatePublicCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return `PT-${Array.from(bytes, (byte) => ALPHABET.charAt(byte % ALPHABET.length)).join('')}`
}
