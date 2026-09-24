// Bloqueio de ferramentas de clonagem/cópia de site (HTTrack, Wget, WebCopier...).
// Não impede quem copia manualmente o HTML, mas derruba os copiadores automáticos.

const COPIADORES = [
  "httrack",
  "webcopier",
  "webzip",
  "web downloader",
  "website extractor",
  "websitesucker",
  "sitesucker",
  "teleport",
  "offline explorer",
  "wget",
  "curl",
  "libwww-perl",
  "python-requests",
  "python-urllib",
  "scrapy",
  "node-fetch",
  "go-http-client",
  "java/",
  "okhttp",
  "http_request2",
  "grab",
  "webreaper",
  "extractor",
  "harvest",
  "copier",
  "cyotek",
  "getleft",
  "pavuk",
  "puf/",
  "wpull",
  "heritrix",
  "nutch",
  "megaindex",
  "dotbot",
  "ahrefsbot",
  "semrushbot",
  "mj12bot",
  "blexbot",
  "serpstatbot",
  "dataforseo",
  "zgrab",
  "masscan",
];

const PERMITIDOS = [
  "googlebot",
  "bingbot",
  "duckduckbot",
  "yandexbot",
  "applebot",
  "twitterbot",
  "facebookexternalhit",
  "linkedinbot",
  "whatsapp",
  "telegrambot",
  "slackbot",
  "discordbot",
  "lighthouse",
  "chrome-lighthouse",
  "pagespeed",
  "uptime",
];

export function ehCopiadorDeSite(request: Request): boolean {
  const ua = (request.headers.get("user-agent") ?? "").toLowerCase();

  // Rotas de API/webhook públicas continuam acessíveis a clientes HTTP.
  const caminho = new URL(request.url).pathname;
  if (caminho.startsWith("/api/")) return false;

  if (!ua.trim()) return true; // navegador nenhum manda user-agent vazio
  if (PERMITIDOS.some((p) => ua.includes(p))) return false;
  return COPIADORES.some((c) => ua.includes(c));
}

export function respostaBloqueada(): Response {
  return new Response(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">` +
      `<title>Acesso não autorizado</title><meta name="robots" content="noindex"></head>` +
      `<body style="font-family:system-ui;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#0f2a22;color:#fff;text-align:center">` +
      `<div><h1 style="font-size:20px;margin:0 0 8px">Acesso não autorizado</h1>` +
      `<p style="opacity:.8;font-size:14px;margin:0">Cópia automatizada deste site não é permitida.</p></div>` +
      `</body></html>`,
    {
      status: 403,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "x-robots-tag": "noindex, nofollow",
      },
    },
  );
}
