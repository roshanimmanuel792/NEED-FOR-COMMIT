/**
 * API base URL.
 * Production (Docker/nginx) always uses same-origin `/api/v1`.
 * Local Vite dev can override with VITE_API_URL.
 */
export const API_BASE =
  import.meta.env.DEV
    ? import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1"
    : "/api/v1";
