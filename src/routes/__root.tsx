import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Rastreamento } from "@/components/site/Rastreamento";
import { CookieConsent } from "@/components/site/CookieConsent";
import { Toaster } from "@/components/ui/sonner";
import { ChatAtendimento } from "@/components/site/ChatAtendimento";
import { InstalarAppBanner } from "@/components/site/InstalarAppBanner";
import { capturarRef } from "@/lib/conta-cliente";
import { iniciarPwa } from "@/lib/pwa-instalar";


function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: import("@tanstack/react-router").ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#063b2b" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Clicou Consulta" },
      { title: "Atendimento Médico Online | Cuidado e Bem-estar | Clicou Consulta" },
      {
        name: "description",
        content:
          "Telemedicina com profissionais de CRM ativo. Avaliamos cada caso com cuidado e orientamos o que for clinicamente indicado para o seu bem-estar.",
      },
      { name: "author", content: "Clicou Consulta" },
      {
        property: "og:title",
        content: "Atendimento Médico Online | Cuidado e Bem-estar | Clicou Consulta",
      },
      {
        property: "og:description",
        content:
          "Telemedicina com profissionais de CRM ativo. Avaliamos cada caso com cuidado e orientamos o que for clinicamente indicado para o seu bem-estar.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://validqrcode.online/" },
      { property: "og:site_name", content: "Clicou Consulta" },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:image", content: "https://validqrcode.online/icon-512.png" },
      { property: "og:image:width", content: "512" },
      { property: "og:image:height", content: "512" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Atendimento Médico Online | Cuidado e Bem-estar | Clicou Consulta" },
      {
        name: "twitter:description",
        content:
          "Telemedicina com profissionais de CRM ativo. Avaliamos cada caso com cuidado e orientamos o que for clinicamente indicado para o seu bem-estar.",
      },
      { name: "twitter:image", content: "https://validqrcode.online/icon-512.png" },
    ],
    links: [
      { rel: "canonical", href: "https://validqrcode.online/" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=Libre+Baskerville:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icon-192.png" },
    ],
    scripts: [
      // Google tags — GTM + Ads Contato + Ads Visualização de página
      {
        async: true,
        src: "https://www.googletagmanager.com/gtag/js?id=GTM-NRZVKD3Z",
      },
      {
        async: true,
        src: "https://www.googletagmanager.com/gtag/js?id=AW-18581535035",
      },
      {
        async: true,
        src: "https://www.googletagmanager.com/gtag/js?id=AW-18565130699",
      },
      {
        children: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','GTM-NRZVKD3Z');gtag('config','AW-18581535035');gtag('config','AW-18565130699');`,
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: "Clicou Consulta",
              url: "https://validqrcode.online/",
              logo: "https://validqrcode.online/icon-512.png",
              description:
                "Telemedicina com profissionais de CRM ativo, foco em bem-estar e orientação clínica individualizada.",
            },
            {
              "@type": "WebSite",
              name: "Clicou Consulta",
              url: "https://validqrcode.online/",
              inLanguage: "pt-BR",
              potentialAction: {
                "@type": "SearchAction",
                target: "https://validqrcode.online/solicitar-atestado",
                "query-input": "required name=search_term_string",
              },
            },
            {
              "@type": "MedicalBusiness",
              name: "Clicou Consulta",
              url: "https://validqrcode.online/",
              image: "https://validqrcode.online/icon-512.png",
              areaServed: "BR",
              availableLanguage: "Portuguese",
            },
          ],
        }),
      },
    ],
  }),

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  // Qualquer página com ?ref=: trava a PRIMEIRA indicação no cookie (não sobrescreve).
  useEffect(() => {
    capturarRef();
  }, []);

  // SW + captura do “Instalar app” (Android/Chrome) o mais cedo possível.
  useEffect(() => iniciarPwa(), []);

  return (
    <QueryClientProvider client={queryClient}>
      <Rastreamento />
      <CookieConsent />
      <Toaster position="top-right" richColors />
      <ChatAtendimento />
      <InstalarAppBanner />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>

  );
}
