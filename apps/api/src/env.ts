export interface Bindings {
  DB: D1Database
  /** Origens liberadas no CORS, separadas por vírgula. */
  ALLOWED_ORIGINS: string
}

export interface AppEnv {
  Bindings: Bindings
}
