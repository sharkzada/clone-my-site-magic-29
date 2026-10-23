/** Páginas do QR / consulta pública — só autenticidade, sem CTA comercial do site. */
export function ePortalConsulta(pathname: string) {
  return pathname.startsWith("/validar") || pathname.startsWith("/consulta-documento");
}
