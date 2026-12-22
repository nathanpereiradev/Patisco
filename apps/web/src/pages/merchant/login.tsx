import { loginMerchantInputSchema, PASSWORD_MAX_LENGTH } from '@patisco/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Field } from '../../components/field'
import { PasswordField } from '../../components/merchant/password-field'
import { buttonClass } from '../../components/ui'
import { readAuthState } from '../../lib/auth-state'
import { toFormErrors } from '../../lib/form-errors'
import { login } from '../../lib/merchant-api'
import { describeFailure, failureOf } from '../../lib/merchant-errors'
import { startMerchantSession } from '../../lib/merchant-session'
import { useFormErrors } from '../../lib/use-form-errors'
import { useTitle } from '../../lib/use-title'

const notices = {
  expired: 'Sua sessão terminou. Entre de novo para continuar de onde parou.',
  signed_out: 'Entre com a conta da loja para abrir o painel.',
  logout: 'Você saiu do painel neste aparelho.',
}

const describe = (path: string) => (path === 'email' ? 'Escreva o e-mail da conta.' : 'Escreva a senha.')

export function LoginPage() {
  useTitle('Entrar no painel')
  const client = useQueryClient()
  const navigate = useNavigate()
  const { reason, from } = readAuthState(useLocation().state)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { formRef, errors, show, clear } = useFormErrors()
  const enter = useMutation({
    mutationFn: login,
    onSuccess: async (session) => {
      startMerchantSession(client, session)
      await navigate(from, { replace: true })
    },
  })

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (enter.isPending) return
    const parsed = loginMerchantInputSchema.safeParse({ email, password })
    if (!parsed.success) {
      show(toFormErrors(parsed.error.issues, describe))
      return
    }
    enter.mutate(parsed.data)
  }

  return (
    <>
      <h1 className="font-display text-headline font-bold md:text-display">Entrar no painel</h1>
      {reason && !enter.isError && (
        <p role="status" className="mt-4 rounded-md bg-surface-2 p-3.5 text-label font-medium">
          {notices[reason]}
        </p>
      )}
      <form ref={formRef} noValidate onSubmit={submit} className="mt-6 space-y-4">
        <Field
          label="E-mail"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          maxLength={254}
          value={email}
          error={errors.email}
          onValue={(text) => {
            setEmail(text)
            clear(['email'])
          }}
        />
        <PasswordField
          name="password"
          autoComplete="current-password"
          maxLength={PASSWORD_MAX_LENGTH}
          value={password}
          error={errors.password}
          onValue={(text) => {
            setPassword(text)
            clear(['password'])
          }}
        />
        {enter.isError && (
          <p role="alert" className="text-label font-medium text-danger">
            {failureOf(enter.error) === 'unauthorized'
              ? 'E-mail ou senha incorretos.'
              : describeFailure(enter.error)}
          </p>
        )}
        <button type="submit" disabled={enter.isPending} className={`${buttonClass()} w-full`}>
          {enter.isPending ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </>
  )
}
