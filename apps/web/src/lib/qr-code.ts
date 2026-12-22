import { renderSVG } from 'uqr'

export const storeUrl = (slug: string) => `${window.location.origin}/${slug}`

/** Preto no branco e margem de 4 módulos, que é o que a norma pede para a câmera ler impresso. */
export const qrCodeSvg = (text: string) => renderSVG(text, { ecc: 'M', border: 4 })

export const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

export const qrFileName = (slug: string) => `patisco-${slug}-qrcode.svg`
