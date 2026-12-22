import { Bone, Loading } from './states'

/** Enquanto o painel baixa ou a sessão é conferida: o mesmo desenho, sem nenhum dado da loja. */
export function PanelFallback() {
  return (
    <Loading label="Abrindo o painel">
      <div className="mx-auto max-w-[1120px] md:grid md:grid-cols-[216px_minmax(0,1fr)] md:gap-10 md:px-6">
        <div className="px-4 md:px-0 md:pt-6">
          <div className="flex h-15 items-center md:h-11">
            <Bone className="h-7 w-29" />
          </div>
          <Bone className="mt-3 h-6 w-44 md:mt-6" />
          <Bone className="mt-3 h-8 w-36" />
        </div>
        <div className="px-4 pt-6 md:px-0 md:pt-8">
          <Bone className="h-8 w-40" />
          <Bone className="mt-5 h-11 w-full" />
          <Bone className="mt-5 h-64 w-full rounded-lg" />
        </div>
      </div>
    </Loading>
  )
}
