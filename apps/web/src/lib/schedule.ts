import { STORE_TIME_ZONE } from '@patisco/shared'

const QUARTER_MS = 15 * 60_000
const HOUR_MS = 3_600_000

// O formato sueco é o do campo `datetime-local`: 2027-01-15 18:00.
const localFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: STORE_TIME_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
})
const longFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: STORE_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const timeFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: STORE_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
})

/** Instante em texto de `datetime-local`, no horário de Brasília. */
export const toLocalInput = (date: Date) => localFormat.format(date).replace(' ', 'T')

/** Lê o campo como horário de Brasília, seja qual for o fuso do aparelho. */
export function fromLocalInput(value: string): string | undefined {
  const wall = Date.parse(`${value}Z`)
  if (Number.isNaN(wall)) return undefined
  let instant = wall
  // Duas passadas acertam a virada, se o horário de verão voltar.
  for (let pass = 0; pass < 2; pass += 1) {
    instant += wall - Date.parse(`${toLocalInput(new Date(instant))}Z`)
  }
  return new Date(instant).toISOString()
}

/** Primeiro quarto de hora que respeita o prazo. */
export const earliestSchedule = (leadTimeHours: number, now: Date) =>
  new Date(Math.ceil((now.getTime() + leadTimeHours * HOUR_MS) / QUARTER_MS) * QUARTER_MS)

/** "sexta-feira, 15 de janeiro, às 18:00" */
export const scheduleLabel = (date: Date) => `${longFormat.format(date)}, às ${timeFormat.format(date)}`

const dayFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: STORE_TIME_ZONE, day: '2-digit', month: '2-digit' })
const localDay = (date: Date) => toLocalInput(date).slice(0, 10)

/** "hoje, às 14:30", "ontem, às 9:05" ou "em 20/12, às 18:00", no horário de Brasília. */
export function orderTimeLabel(date: Date, now: Date): string {
  const day = localDay(date)
  const time = timeFormat.format(date)
  if (day === localDay(now)) return `hoje, às ${time}`
  if (day === localDay(new Date(now.getTime() - 24 * HOUR_MS))) return `ontem, às ${time}`
  return `em ${dayFormat.format(date)}, às ${time}`
}
