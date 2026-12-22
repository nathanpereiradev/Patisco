import { createContext, use } from 'react'

export type Notify = (text: string) => void

export const NoticeContext = createContext<Notify | null>(null)

export function useNotify(): Notify {
  const notify = use(NoticeContext)
  if (!notify) throw new Error('useNotify precisa do NoticeProvider.')
  return notify
}
