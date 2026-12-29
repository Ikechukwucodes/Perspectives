// In development, route API requests through Vite so changing frontend ports
// does not create browser CORS failures. Production can set VITE_API_URL when
// the API is hosted separately.
export const apiBase = import.meta.env.DEV
  ? ""
  : (import.meta.env.VITE_API_URL ?? "");
