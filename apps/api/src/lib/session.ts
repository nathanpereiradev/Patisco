import type { Context } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import { toHex } from './encoding'

export const SESSION_DAYS = 14
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60
const COOKIE = 'patisco_session'
const TOKEN = /^[0-9a-f]{64}$/

export interface NewSession {
  id: string
  /** Vai só no cookie. O banco recebe o `tokenHash`. */
  token: string
  tokenHash: string
  createdAt: string
  expiresAt: string
}

async function hashToken(token: string): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))))
}

export async function newSession(now = new Date()): Promise<NewSession> {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)))
  return {
    id: crypto.randomUUID(),
    token,
    tokenHash: await hashToken(token),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_SECONDS * 1000).toISOString(),
  }
}

/** Em HTTPS o cookie é `Secure` e leva o prefixo `__Host-`; em HTTP local o navegador recusaria os dois. */
const isHttps = (c: Context) => new URL(c.req.url).protocol === 'https:'

function writeCookie(c: Context, value: string, maxAge: number) {
  const secure = isHttps(c)
  setCookie(c, COOKIE, value, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    maxAge,
    secure,
    ...(secure && { prefix: 'host' as const }),
  })
}

export const setSessionCookie = (c: Context, token: string) => {
  writeCookie(c, token, SESSION_SECONDS)
}

export const clearSessionCookie = (c: Context) => {
  writeCookie(c, '', 0)
}

/** SHA-256 do token do cookie, ou nulo se ele não existir ou não tiver o formato certo. */
export async function readSessionHash(c: Context): Promise<string | null> {
  const token = isHttps(c) ? getCookie(c, COOKIE, 'host') : getCookie(c, COOKIE)
  return token && TOKEN.test(token) ? hashToken(token) : null
}
