import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { NoticeContext } from './notice-context'

const NOTICE_MS = 6000

/** Aviso curto do que acabou de acontecer, falado também pelo leitor de tela. */
export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState({ text: '', count: 0 })
  const notify = useCallback((text: string) => {
    setNotice((last) => ({ text, count: last.count + 1 }))
  }, [])

  useEffect(() => {
    if (!notice.text) return
    const timer = setTimeout(() => {
      setNotice((last) => ({ ...last, text: '' }))
    }, NOTICE_MS)
    return () => {
      clearTimeout(timer)
    }
  }, [notice])

  return (
    <NoticeContext value={notify}>
      {children}
      <div role="status">
        {notice.text && (
          <p
            key={notice.count}
            className="notice fixed inset-x-4 z-20 mx-auto max-w-md rounded-lg border border-line bg-surface px-4 py-3 text-label font-medium shadow-(--shadow-float)"
          >
            {notice.text}
          </p>
        )}
      </div>
    </NoticeContext>
  )
}
