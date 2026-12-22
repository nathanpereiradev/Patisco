import { normalizePhone } from '@patisco/shared'

/** Máscara de telefone enquanto se digita. Entende número colado ou preenchido com +55. */
export function formatPhone(text: string): string {
  let digits = text.replace(/\D/g, '')
  const hasCountryCode =
    text.trim().startsWith('+55') ||
    digits.length > 12 ||
    (digits.length === 12 && normalizePhone(digits.slice(0, 11)) === null)
  if (hasCountryCode && digits.startsWith('55')) digits = digits.slice(2)
  digits = digits.slice(0, 11)

  if (digits.length === 0) return ''
  if (digits.length <= 2) return `(${digits}`
  const head = digits.length > 10 ? 7 : 6
  const start = `(${digits.slice(0, 2)}) ${digits.slice(2, head)}`
  return digits.length > head ? `${start}-${digits.slice(head)}` : start
}
