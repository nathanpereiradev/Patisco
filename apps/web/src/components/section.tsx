import type { ReactNode } from 'react'

/** Bloco de formulário com título. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="font-display text-headline font-bold">{title}</h2>
      <div className="mt-3 space-y-4">{children}</div>
    </section>
  )
}
