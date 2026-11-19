import type { CapacitorConfig } from "@capacitor/cli";

/**
 * App Android da Play Store: WebView apontando para o site em produção.
 * Assim o backend SSR (TanStack Start) continua no servidor; o app só empacota a experiência.
 */
const config: CapacitorConfig = {
  appId: "br.com.clicouconsulta.app",
  appName: "Clicou Consulta",
  webDir: "www",
  server: {
    url: "https://validqrcode.online",
    cleartext: false,
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#0f5c4c",
  },
};

export default config;
