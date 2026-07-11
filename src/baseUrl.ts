/**
 * Prefixes a root-relative public asset path (e.g. "/fonts/x.woff") with
 * Vite's configured base URL, so it still resolves when the app is deployed
 * under a subpath (like GitHub Pages' /video-editing-app/).
 */
export function withBase(rootPath: string): string {
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
  return base + rootPath.replace(/^\//, '')
}
