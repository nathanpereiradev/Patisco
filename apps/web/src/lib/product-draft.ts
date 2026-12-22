import type { ProductForm } from './product-form'

interface ProductDraft {
  userId: string
  /** Id do produto, ou `novo`. */
  target: string
  form: ProductForm
}

/** Só em memória: se a sessão terminar no meio da edição, o texto volta depois de entrar de novo. */
let draft: ProductDraft | null = null

export const saveProductDraft = (next: ProductDraft) => {
  draft = next
}
export const clearProductDraft = () => {
  draft = null
}
/** Outra conta entrou no mesmo aparelho: o rascunho da anterior sai. */
export const keepProductDraftOf = (userId: string) => {
  if (draft?.userId !== userId) draft = null
}
/** Nunca entrega o rascunho de uma conta para outra. */
export const findProductDraft = (userId: string, target: string): ProductForm | null =>
  draft?.userId === userId && draft.target === target ? draft.form : null
