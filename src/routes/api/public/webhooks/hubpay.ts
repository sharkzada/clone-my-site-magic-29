import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/webhooks/hubpay")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        const assinatura =
          request.headers.get("x-hubpay-signature") ?? request.headers.get("X-HubPay-Signature");
        const { conferirAssinatura, situacaoLocal } = await import("@/lib/pagamentos.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // Cada operador pode ter a própria conta no gateway, logo o webhook pode vir assinado
        // com o segredo dele em vez do segredo padrão do site.
        const { data: segredosLinhas } = await supabaseAdmin
          .from("operadores")
          .select("gateway_webhook_secret");
        const segredosExtras = ((segredosLinhas ?? []) as { gateway_webhook_secret: string }[])
          .map((l) => l.gateway_webhook_secret)
          .filter(Boolean);
        if (!(await conferirAssinatura(raw, assinatura, segredosExtras))) {
          return new Response("Invalid signature", { status: 401 });
        }

        let payload: { event?: string; data?: Record<string, unknown> } = {};
        try {
          payload = JSON.parse(raw);
        } catch {
          return new Response("Invalid body", { status: 400 });
        }

        const dados = payload.data ?? {};
        const evento = String(payload.event ?? "").toLowerCase();
        const extBruto = String(dados["externalId"] ?? "").trim();
        if (extBruto.startsWith("SAQUE_") || evento.startsWith("withdrawal.")) {
          const saqueId = extBruto.startsWith("SAQUE_")
            ? extBruto.slice(6)
            : String(dados["externalId"] ?? "")
                .trim()
                .replace(/^SAQUE_/i, "");
          if (!saqueId) return new Response("ok");
          const st = situacaoLocal(String(dados["status"] ?? ""));
          // Evento do webhook manda; status no body é fallback (evita ficar preso em "processando").
          let novo: "pago" | "recusado" | null = null;
          if (evento === "withdrawal.paid" || st === "pago") novo = "pago";
          else if (
            evento === "withdrawal.rejected" ||
            st === "cancelado" ||
            st === "expirado"
          ) {
            novo = "recusado";
          }
          if (novo) {
            const { error: e2 } = await supabaseAdmin
              .from("saques")
              .update({ status: novo } as never)
              .eq("id", saqueId)
              .in("status", ["pendente", "processando"]);
            if (e2) console.error("[hubpay webhook saque]", e2.message);
          }
          return new Response("ok");
        }
        // externalId = "CODIGO-sufixo". Atestado: ABC123-xyz → ABC123.
        // Encaminhamento: CFMP-RM-XXXXXXXX-xyz → remove só o sufixo final.
        // Cobrança chat: COB-XXXXXXXX-xyz → remove só o sufixo final.
        const extPago = String(dados["externalId"] ?? "").trim();
        const externalId =
          extPago.startsWith("CFMP-") || extPago.startsWith("COB-")
            ? extPago.replace(/-[^-]+$/, "")
            : (extPago.split("-")[0] ?? "");
        const pagamentoId = String(dados["id"] ?? "").trim();
        if (!externalId && !pagamentoId) return new Response("ok");

        const status = situacaoLocal(String(dados["status"] ?? ""));
        const { ehCodigoCfmpAtestado, ehCodigoEncaminhamento, promoverCodigoAtestado } =
          await import("@/lib/codigo-documento");
        const ehEnc = ehCodigoEncaminhamento(externalId);
        const ehCob = externalId.startsWith("COB-");
        const tabela = ehCob ? "cobrancas_chat" : ehEnc ? "encaminhamentos" : "atestados";
        const campos: Record<string, unknown> = {
          pagamento_status: status,
          pago_em: status === "pago" ? new Date().toISOString() : null,
        };
        // Encaminhamento pago → valida na hora (libera QR/código na consulta pública).
        if (ehEnc && status === "pago") {
          campos.status = "emitido";
          campos.emitido_em = new Date().toISOString();
        }
        // Atestado pago com código curto legado → promove para CFMP-AT-XXXXXXXX.
        if (!ehEnc && !ehCob && status === "pago" && externalId && !ehCodigoCfmpAtestado(externalId)) {
          campos.codigo = promoverCodigoAtestado(externalId);
        }
        const query = supabaseAdmin.from(tabela).update(campos as never);
        const { error } = externalId
          ? await query.eq("codigo", externalId)
          : await query.eq("pagamento_id", pagamentoId);
        if (error) console.error("[hubpay webhook]", error.message);

        if (ehCob && status === "pago" && externalId) {
          const { data: cob } = await supabaseAdmin
            .from("cobrancas_chat")
            .select("conversa_id,valor,descricao")
            .eq("codigo", externalId)
            .maybeSingle();
          const c = cob as { conversa_id?: string; valor?: number; descricao?: string } | null;
          if (c?.conversa_id) {
            const v = Number(c.valor ?? 0)
              .toFixed(2)
              .replace(".", ",");
            await supabaseAdmin.from("mensagens_chat").insert({
              conversa_id: c.conversa_id,
              autor: "equipe",
              autor_nome: "Sistema",
              texto: `✅ Pagamento confirmado: R$ ${v} (${c.descricao || "documento"}).`,
            } as never);
          }
        }

        return new Response("ok");
      },
    },
  },
});
