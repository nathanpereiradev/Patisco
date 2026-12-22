import { useState, type ComponentProps } from 'react'
import { Field } from '../field'

type PasswordFieldProps = Pick<
  ComponentProps<typeof Field>,
  'name' | 'autoComplete' | 'maxLength' | 'value' | 'error' | 'hint' | 'onValue'
>

export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <Field {...props} label="Senha" type={visible ? 'text' : 'password'} spellCheck={false} autoCapitalize="none" />
      <label className="mt-1 inline-flex min-h-11 items-center gap-2.5 text-label">
        <input
          type="checkbox"
          checked={visible}
          onChange={(event) => {
            setVisible(event.target.checked)
          }}
          className="size-5 accent-(--text)"
        />
        Mostrar senha
      </label>
    </div>
  )
}
