import logoDark from '../../../../brand/logo-full-dark.svg'
import logoLight from '../../../../brand/logo-full-light.svg'

/** As duas versões ficam na página e o tema mostra uma, sem piscar na troca. */
export function Logo({ alt }: { alt: string }) {
  return (
    <>
      <img src={logoLight} alt={alt} width={116} height={28} className="logo-on-light" />
      <img src={logoDark} alt={alt} width={116} height={28} className="logo-on-dark" />
    </>
  )
}
