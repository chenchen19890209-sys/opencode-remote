/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RELAY_URL: string;
  readonly VITE_AUTH_TOKEN: string;
  readonly VITE_SESSION_ID: string;
  readonly VITE_DEBUG: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
