import { CircleHalfIcon } from '@phosphor-icons/react/dist/csr/CircleHalf'
import { MoonIcon } from '@phosphor-icons/react/dist/csr/Moon'
import { SunIcon } from '@phosphor-icons/react/dist/csr/Sun'
import { themePreference, type Theme } from '../lib/theme'
import { iconButtonClass } from './ui'

const options = [
  { theme: 'light', label: 'Claro', Icon: SunIcon },
  { theme: 'dark', label: 'Escuro', Icon: MoonIcon },
  { theme: 'auto', label: 'Automático', Icon: CircleHalfIcon },
] as const satisfies { theme: Theme; label: string; Icon: unknown }[]

export function ThemeMenu() {
  const theme = themePreference.use()
  const current = options.find((option) => option.theme === theme) ?? options[0]

  return (
    <>
      <button
        type="button"
        popoverTarget="tema"
        aria-label={`Tema: ${current.label}`}
        className={iconButtonClass}
      >
        <current.Icon size={24} aria-hidden="true" />
      </button>
      {/* `popover` nativo: fecha com Esc e com toque fora. */}
      <div id="tema" popover="auto" className="menu w-52 rounded-lg border border-line bg-surface p-2 text-ink">
        <fieldset>
          <legend className="sr-only">Tema do aplicativo</legend>
          {options.map(({ theme: value, label, Icon }) => (
            <label
              key={value}
              className="flex h-11 items-center gap-3 rounded-sm px-3 text-label font-medium hover:bg-surface-2 has-checked:bg-surface-2 has-focus-visible:outline-2 has-focus-visible:outline-(--focus)"
            >
              <Icon size={20} aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <input
                type="radio"
                name="tema"
                value={value}
                checked={theme === value}
                onChange={() => {
                  themePreference.set(value)
                }}
                className="size-4 accent-(--text)"
              />
            </label>
          ))}
        </fieldset>
      </div>
    </>
  )
}
