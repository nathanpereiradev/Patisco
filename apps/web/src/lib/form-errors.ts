import type { RuleIssue } from '@patisco/shared'
import type { z } from 'zod'

/** Mensagem por caminho do campo, como a API devolve: `option_groups.0.name`. */
export type FormErrors = Record<string, string>

const DEFAULT_MESSAGE = 'Confira este campo.'

/** Junta erros do esquema e da API. `describe` dá a mensagem do campo; a regra própria do esquema vence. */
export function toFormErrors(
  issues: readonly (z.core.$ZodIssue | RuleIssue)[],
  describe: (path: string) => string | undefined,
): FormErrors {
  const errors: FormErrors = {}
  for (const issue of issues) {
    const path = 'field' in issue ? issue.field : issue.path.map(String).join('.')
    const own = 'field' in issue || issue.code === 'custom' ? issue.message : undefined
    // "Valor inválido." é o texto genérico da API: o da tela diz o que fazer.
    errors[path] ??= (own === 'Valor inválido.' ? undefined : own) ?? describe(path) ?? DEFAULT_MESSAGE
  }
  return errors
}

/** Só o que mudou: evita desfazer o que outra aba salvou em outro campo. */
export function changedFields<T extends object>(before: T, after: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(after).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof T]),
    ),
  ) as Partial<T>
}

export const withoutErrors = (errors: FormErrors, fields: string[]): FormErrors =>
  Object.fromEntries(
    Object.entries(errors).filter(([path]) => !fields.some((field) => path === field || path.startsWith(`${field}.`))),
  )
