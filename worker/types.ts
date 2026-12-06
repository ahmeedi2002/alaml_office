export interface Env {
  DB: D1Database;
  IMAGES: R2Bucket;
  ASSETS?: Fetcher;
  SESSION_SECRET?: string;
  ADMIN_SETUP_TOKEN?: string;
  APP_ORIGIN?: string;
  ENVIRONMENT?: string;
  COOKIE_SAMESITE?: string;
  PUBLIC_CACHE_MAX_AGE?: string;
}

export interface AuthenticatedAdmin {
  id: string;
  username: string;
  displayName: string;
  role: string;
  sessionId: string;
}
