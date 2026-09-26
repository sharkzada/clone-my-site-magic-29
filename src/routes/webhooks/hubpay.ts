import { createFileRoute } from "@tanstack/react-router";

// Alias: a Hub Pay está configurada com /webhooks/hubpay. Repassa para o webhook oficial.
export const Route = createFileRoute("/webhooks/hubpay")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        const url = new URL("/api/public/webhooks/hubpay", request.url);
        const headers = new Headers();
        const sig = request.headers.get("x-hubpay-signature");
        if (sig) headers.set("x-hubpay-signature", sig);
        headers.set("content-type", request.headers.get("content-type") ?? "application/json");
        const r = await fetch(url, { method: "POST", headers, body: raw });
        return new Response(await r.text(), { status: r.status });
      },
    },
  },
});
