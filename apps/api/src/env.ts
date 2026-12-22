export interface Bindings {
  DB: D1Database
  /** Fotos das lojas. */
  MEDIA_BUCKET: R2Bucket
  /** Origens liberadas no CORS e na proteção CSRF do painel, separadas por vírgula. */
  ALLOWED_ORIGINS: string
}

export interface AppEnv {
  Bindings: Bindings
}

export interface MerchantUser {
  id: string
  name: string
  email: string
}

/** Rotas depois de `requireMerchant`: usuário e loja vêm da sessão, nunca da requisição. */
export interface MerchantEnv extends AppEnv {
  Variables: {
    merchantUser: MerchantUser
    storeId: string
  }
}
