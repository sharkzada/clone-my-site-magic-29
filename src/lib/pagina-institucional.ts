/** Páginas só de conteúdo (Ads / institucional): sem menu, CTA, WhatsApp nem links do rodapé. */
const INSTITUCIONAIS = new Set([
  "/blog",
  "/infos",
  "/guia",
  "/privacidade",
  "/termos",
  "/cookies",
]);

export function ehPaginaInstitucional(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return INSTITUCIONAIS.has(path);
}
