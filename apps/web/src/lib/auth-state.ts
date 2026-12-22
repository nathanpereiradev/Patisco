export interface AuthState {
  reason?: 'expired' | 'signed_out' | 'logout'
  /** Tela do painel para onde voltar depois de entrar. */
  from?: string
}

/** O estado vem do histórico do navegador: confere tudo, e só volta para dentro do painel. */
export function readAuthState(state: unknown): { reason: AuthState['reason']; from: string } {
  const { reason, from } = (typeof state === 'object' && state !== null ? state : {}) as Record<string, unknown>
  return {
    reason: reason === 'expired' || reason === 'signed_out' || reason === 'logout' ? reason : undefined,
    from: typeof from === 'string' && /^\/painel(?:[/?]|$)/.test(from) ? from : '/painel',
  }
}
