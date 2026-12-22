import { env } from 'cloudflare:workers'
import {
  MAX_IMAGE_BYTES,
  merchantProductResponseSchema,
  merchantStoreResponseSchema,
  uploadImageResponseSchema,
} from '@patisco/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { applySeed, request } from './helpers'
import { call, expectError, expectOk, login, NUVEM, PNG, TORTO, upload } from './merchant-helpers'

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70])
const WEBP = new Uint8Array([...'RIFF\x04\x00\x00\x00WEBPVP8 '].map((char) => char.charCodeAt(0)))
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'

let cookie = ''
beforeEach(async () => {
  await applySeed()
  await env.DB.prepare('UPDATE stores SET logo_url = NULL, cover_url = NULL').run()
  cookie = await login(NUVEM.email)
})

const stored = async () => (await env.MEDIA_BUCKET.list()).objects.length
const send = async (session = cookie) =>
  (await expectOk(await upload(session, PNG), uploadImageResponseSchema, 201)).data

describe('envio', () => {
  it.each([
    ['PNG', PNG, 'png', 'image/png'],
    ['JPEG', JPEG, 'jpg', 'image/jpeg'],
    ['WebP', WEBP, 'webp', 'image/webp'],
  ])('aceita %s e entrega com cabeçalhos seguros', async (_name, bytes, extension, type) => {
    // Nome e tipo declarados errados de propósito: vale o conteúdo.
    const response = await upload(cookie, bytes, 'arquivo.txt', 'text/html')
    const { data } = await expectOk(response, uploadImageResponseSchema, 201)
    expect(data.key).toMatch(new RegExp(`^stores/${NUVEM.store}/[0-9a-f-]{36}\\.${extension}$`))
    expect((await env.MEDIA_BUCKET.head(data.key))?.httpMetadata?.contentType).toBe(type)

    const served = await request(data.url)
    expect(served.status).toBe(200)
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(bytes)
    expect(served.headers.get('Content-Type')).toBe(type)
    expect(served.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(served.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable')
    expect(served.headers.get('Cross-Origin-Resource-Policy')).toBe('cross-origin')
    expect(served.headers.get('Content-Security-Policy')).toContain('sandbox')
  })

  it.each([
    ['SVG', SVG, 'foto.svg', 'image/svg+xml'],
    ['SVG disfarçado de PNG', SVG, 'foto.png', 'image/png'],
    ['HTML disfarçado de JPEG', '<!doctype html><script>1</script>', 'foto.jpg', 'image/jpeg'],
    ['GIF', 'GIF89a......', 'foto.webp', 'image/webp'],
    ['RIFF que não é WebP', 'RIFF\x04\x00\x00\x00WAVEfmt ', 'foto.webp', 'image/webp'],
    ['arquivo vazio', '', 'foto.png', 'image/png'],
  ])('recusa %s', async (_name, content, name, type) => {
    const before = await stored()
    await expectError(await upload(cookie, content, name, type), 415, 'unsupported_media_type')
    expect(await stored()).toBe(before)
  })

  it('aceita o limite exato e recusa um byte a mais ou um corpo enorme', async () => {
    const image = (size: number) => {
      const bytes = new Uint8Array(size)
      bytes.set(PNG)
      return bytes
    }
    expect((await upload(cookie, image(MAX_IMAGE_BYTES))).status).toBe(201)
    const before = await stored()
    await expectError(await upload(cookie, image(MAX_IMAGE_BYTES + 1)), 413, 'payload_too_large')
    await expectError(await upload(cookie, image(MAX_IMAGE_BYTES * 2)), 413, 'payload_too_large')
    expect(await stored()).toBe(before)
  })

  it('exige um arquivo em multipart', async () => {
    const path = '/api/merchant/uploads/image'
    await expectError(await call(path, { method: 'POST', cookie, body: { file: 'x' } }), 400, 'validation_error')
    const text = new FormData()
    text.set('file', 'não é arquivo')
    await expectError(await call(path, { method: 'POST', cookie, body: text }), 400, 'validation_error')
    const two = new FormData()
    two.append('file', new File([PNG], 'a.png'))
    two.append('file', new File([PNG], 'b.png'))
    await expectError(await call(path, { method: 'POST', cookie, body: two }), 400, 'validation_error')
  })
})

describe('leitura', () => {
  it.each([
    '/api/media/',
    '/api/media/segredo.txt',
    '/api/media/stores/x/segredo.png',
    '/api/media/stores/x/%2e%2e/segredo.txt',
    '/api/media/..%2f..%2fsegredo.txt',
    '/api/media/stores/x/0f8fad5b-d9cb-469f-a165-70867728950e.svg',
    '/api/media/stores/x/0f8fad5b-d9cb-469f-a165-70867728950e.png',
  ])('responde 404 sem cache para %s', async (path) => {
    await env.MEDIA_BUCKET.put('segredo.txt', 'segredo')
    await env.MEDIA_BUCKET.put('stores/x/segredo.png', 'segredo')
    const response = await request(path)
    await expectError(response, 404, 'not_found')
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  })
})

describe('vínculo com loja e produto', () => {
  const patch = (path: string, body: unknown) => call(`/api/merchant${path}`, { method: 'PATCH', cookie, body })

  it('aceita foto própria e permite remover', async () => {
    const { url } = await send()
    const store = await expectOk(await patch('/store', { logo_url: url, cover_url: url }), merchantStoreResponseSchema)
    expect(store.data).toMatchObject({ logo_url: url, cover_url: url })
    const product = '/products/seed-cupcake-banana'
    expect((await expectOk(await patch(product, { image_url: url }), merchantProductResponseSchema)).data.image_url).toBe(url)
    expect((await expectOk(await patch(product, { image_url: null }), merchantProductResponseSchema)).data.image_url).toBeNull()
  })

  it('recusa foto de outra loja com o mesmo erro de foto inexistente', async () => {
    const { url } = await send(await login(TORTO.email))
    const missing = `/api/media/stores/${NUVEM.store}/0f8fad5b-d9cb-469f-a165-70867728950e.png`
    for (const [path, field] of [
      ['/store', 'logo_url'],
      ['/store', 'cover_url'],
      ['/products/seed-cupcake-banana', 'image_url'],
    ] as const) {
      const foreign = await expectError(await patch(path, { [field]: url }), 422, 'invalid_image')
      expect(await expectError(await patch(path, { [field]: missing }), 422, 'invalid_image')).toEqual(foreign)
    }
    const product = {
      category: 'petiscos-naturais',
      name: 'Teste',
      price_cents: 100,
      species: 'dog',
      availability_type: 'ready',
      image_url: url,
    }
    const created = await call('/api/merchant/products', { method: 'POST', cookie, body: product })
    await expectError(created, 422, 'invalid_image')
  })

  it.each(['javascript:alert(1)', 'https://exemplo.invalid/a.png', 'data:image/png;base64,AAAA'])(
    'recusa a URL %s',
    async (url) => {
      await expectError(await patch('/store', { logo_url: url }), 400, 'validation_error')
    },
  )
})
