const choiceClass =
  'flex min-h-14 items-center gap-3 rounded-md border border-line-strong bg-surface px-3.5 py-2 has-checked:border-ink has-checked:bg-surface-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)'

interface ChoiceProps {
  name: string
  label: string
  detail?: string
  checked: boolean
  onChoose: () => void
}

/** Uma alternativa de um grupo de escolha única. */
export function Choice({ name, label, detail, checked, onChoose }: ChoiceProps) {
  return (
    <label className={choiceClass}>
      <input type="radio" name={name} checked={checked} onChange={onChoose} className="size-5 shrink-0 accent-(--action)" />
      <span className="min-w-0">
        <span className="block text-body font-medium">{label}</span>
        {detail && <span className="tabular block text-label text-muted">{detail}</span>}
      </span>
    </label>
  )
}
