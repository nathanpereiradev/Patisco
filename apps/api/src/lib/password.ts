import { fromBase64, toBase64 } from './encoding'

const ALGORITHM = 'pbkdf2-sha256'
/** Teto do PBKDF2 em produção no Workers. Vai gravado no hash para poder mudar sem invalidar senhas. */
const ITERATIONS = 100_000
const SALT_BYTES = 16
const HASH_BYTES = 32

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  // NFKC: a mesma senha com acento digitada em outro teclado gera os mesmos bytes.
  const secret = new TextEncoder().encode(password.normalize('NFKC'))
  const key = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    HASH_BYTES * 8,
  )
  return new Uint8Array(bits)
}

const format = (iterations: number, salt: Uint8Array, hash: Uint8Array) =>
  [ALGORITHM, iterations, toBase64(salt), toBase64(hash)].join('$')

/** `algoritmo$iterações$salt$hash`, com salt e hash em base64. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  return format(ITERATIONS, salt, await derive(password, salt, ITERATIONS))
}

/** Hash que nenhuma senha conhecida atende: iguala o tempo do login quando o e-mail não existe. */
const DUMMY_HASH = format(ITERATIONS, new Uint8Array(SALT_BYTES), new Uint8Array(HASH_BYTES))

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const [algorithm, iterations, salt, hash] = (stored ?? DUMMY_HASH).split('$')
  if (algorithm !== ALGORITHM || !salt || !hash) throw new Error('Hash de senha em formato desconhecido')
  const expected = fromBase64(hash)
  const actual = await derive(password, fromBase64(salt), Number(iterations))
  const matches = expected.byteLength === actual.byteLength && crypto.subtle.timingSafeEqual(actual, expected)
  return stored !== null && matches
}
