import { createServerFn } from "@tanstack/react-start";
import { clienteAdmin } from "./atestados.server";
import { ehCodigoEncaminhamento } from "./codigo-documento";

type LinhaAtestado = {
  id: string;
  codigo: string;
  paciente_nome: string;
  email: string | null;
  telefone: string;
  cpf: string | null;
  valor: number;
  dias: number;
  pagamento_id: string | null;
  pagamento_status: string | null;
  pix_qrcode: string | null;
  pix_copia_cola: string | null;
  pix_expira_em: string | null;
  operador_codigo: string | null;
};

/** Chave da conta do gateway do operador que originou o pedido (vazio = conta padrão do site). */
async function chaveDoOperador(
  supabase: Awaited<ReturnType<typeof clienteAdmin>>,
  codigoOperador: string | null,
): Promise<string | null> {
  if (!codigoOperador) return null;
  const { data } = await supabase
    .from("operadores")
    .select("gateway_api_key")
    .eq("codigo", codigoOperador)
    .maybeSingle();
  const chave = (data as { gateway_api_key: string } | null)?.gateway_api_key ?? "";
  return chave.trim() || null;
}

export const gerarPix = createServerFn({ method: "POST" })
  .inputValidator((input: { codigo: string; origem?: string }) => ({
    codigo: String(input.codigo ?? "")
      .trim()
      .slice(0, 40)
      .toUpperCase()
      .replace(/\s+/g, ""),
    origem: String(input.origem ?? "").slice(0, 200),
  }))
  .handler(async ({ data }) => {
    if (!data.codigo) throw new Error("Código do pedido inválido.");
    const supabase = await clienteAdmin();

    // Cobrança avulsa do chat (COB-…) — valor definido pelo médico.
    const ehCob = data.codigo.startsWith("COB-");
    if (ehCob) {
      const { data: linha } = await supabase
        .from("cobrancas_chat")
        .select(
          "id,codigo,valor,descricao,pagamento_id,pagamento_status,pix_qrcode,pix_copia_cola,pix_expira_em,operador_codigo,conversa_id",
        )
        .eq("codigo", data.codigo)
        .maybeSingle();
      const registro = linha as Record<string, unknown> | null;
      if (!registro) throw new Error("Cobrança não encontrada.");
      if (registro["pagamento_status"] === "pago") {
        return {
          status: "pago",
          qrCode: (registro["pix_qrcode"] as string) ?? null,
          qrCodeText: (registro["pix_copia_cola"] as string) ?? null,
          expiresAt: (registro["pix_expira_em"] as string) ?? null,
          valor: Number(registro["valor"]),
        };
      }
      const centavos = Math.round(Number(registro["valor"]) * 100);
      if (centavos < 100) throw new Error("Valor inválido para pagamento.");
      let base = (data.origem || process.env["SITE_URL"] || "").replace(/\/$/, "");
      if (!base.startsWith("https://")) {
        base = (process.env["SITE_URL"] || "https://validqrcode.online").replace(/\/$/, "");
      }
      const { criarCobrancaPix, situacaoLocal, buscarPorExternalId } = await import("./pagamentos.server");
      const apiKey = await chaveDoOperador(supabase, (registro["operador_codigo"] as string) ?? null);
      const externalId = `${registro["codigo"]}-${Date.now().toString(36)}`;
      let cobranca;
      try {
        cobranca = await criarCobrancaPix({
          apiKey,
          amount: centavos,
          externalId,
          descricao: `${String(registro["descricao"] || "Documento médico")} - ${registro["codigo"]}`,
          postbackUrl: `${base}/api/public/webhooks/hubpay`,
          cliente: { nome: "Cliente", email: "", telefone: "", cpf: "" },
        });
      } catch (erro) {
        const existente = await buscarPorExternalId(externalId, apiKey);
        if (!existente?.qrCodeText) throw erro;
        cobranca = existente;
      }
      const status = situacaoLocal(cobranca.status);
      await supabase
        .from("cobrancas_chat")
        .update({
          pagamento_id: cobranca.id,
          pagamento_txid: cobranca.txId,
          pagamento_status: status,
          pix_qrcode: cobranca.qrCode,
          pix_copia_cola: cobranca.qrCodeText,
          pix_expira_em: cobranca.expiresAt,
        } as never)
        .eq("id", registro["id"]);
      return {
        status,
        qrCode: cobranca.qrCode,
        qrCodeText: cobranca.qrCodeText,
        expiresAt: cobranca.expiresAt,
        valor: Number(registro["valor"]),
      };
    }

    // Encaminhamento (CFMP-RM/EM/RC/EX-…) — atestado usa CFMP-AT-…
    const ehEnc = ehCodigoEncaminhamento(data.codigo);
    if (ehEnc) {
      const { data: linha } = await supabase
        .from("encaminhamentos")
        .select(
          "id,codigo,paciente_nome,email,telefone,paciente_cpf,telefone_contato,valor,pagamento_id,pagamento_status,pix_qrcode,pix_copia_cola,pix_expira_em,operador_codigo",
        )
        .eq("codigo", data.codigo)
        .maybeSingle();
      const registro = linha as Record<string, unknown> | null;
      if (!registro) throw new Error("Pedido de encaminhamento não encontrado.");
      if (registro["pagamento_status"] === "pago") {
        return {
          status: "pago",
          qrCode: (registro["pix_qrcode"] as string) ?? null,
          qrCodeText: (registro["pix_copia_cola"] as string) ?? null,
          expiresAt: (registro["pix_expira_em"] as string) ?? null,
          valor: Number(registro["valor"]),
        };
      }
      const centavos = Math.round(Number(registro["valor"]) * 100);
      if (centavos < 100) throw new Error("Valor do pedido inválido para pagamento.");
      let base = (data.origem || process.env["SITE_URL"] || "").replace(/\/$/, "");
      if (!base.startsWith("https://")) {
        base = (process.env["SITE_URL"] || "https://validqrcode.online").replace(/\/$/, "");
      }
      const { criarCobrancaPix, situacaoLocal, buscarPorExternalId } = await import("./pagamentos.server");
      const apiKey = await chaveDoOperador(supabase, (registro["operador_codigo"] as string) ?? null);
      const externalId = `${registro["codigo"]}-${Date.now().toString(36)}`;
      let cobranca;
      try {
        cobranca = await criarCobrancaPix({
          apiKey,
          amount: centavos,
          externalId,
          descricao: `Encaminhamento / relatório médico - ${registro["codigo"]}`,
          postbackUrl: `${base}/api/public/webhooks/hubpay`,
          cliente: {
            nome: String(registro["paciente_nome"] ?? ""),
            email: String(registro["email"] ?? ""),
            telefone: String(registro["telefone_contato"] || registro["telefone"] || ""),
            cpf: String(registro["paciente_cpf"] ?? ""),
          },
        });
      } catch (erro) {
        const existente = await buscarPorExternalId(externalId, apiKey);
        if (!existente?.qrCodeText) throw erro;
        cobranca = existente;
      }
      const status = situacaoLocal(cobranca.status);
      await supabase
        .from("encaminhamentos")
        .update({
          pagamento_id: cobranca.id,
          pagamento_txid: cobranca.txId,
          pagamento_status: status,
          pix_qrcode: cobranca.qrCode,
          pix_copia_cola: cobranca.qrCodeText,
          pix_expira_em: cobranca.expiresAt,
        } as never)
        .eq("id", registro["id"]);
      return {
        status,
        qrCode: cobranca.qrCode,
        qrCodeText: cobranca.qrCodeText,
        expiresAt: cobranca.expiresAt,
        valor: Number(registro["valor"]),
      };
    }

    const { data: linha } = await supabase
      .from("atestados")
      .select(
        "id,codigo,paciente_nome,email,telefone,cpf,valor,dias,pagamento_id,pagamento_status,pix_qrcode,pix_copia_cola,pix_expira_em,operador_codigo",
      )
      .eq("codigo", data.codigo)
      .maybeSingle();
    const registro = linha as LinhaAtestado | null;
    if (!registro) throw new Error("Pedido não encontrado.");
    if (registro.pagamento_status === "pago") {
      return {
        status: "pago",
        qrCode: registro.pix_qrcode,
        qrCodeText: registro.pix_copia_cola,
        expiresAt: registro.pix_expira_em,
        valor: Number(registro.valor),
      };
    }

    // Cada clique em "Pagar agora" gera uma NOVA transação Pix no gateway.
    const centavos = Math.round(Number(registro.valor) * 100);
    if (centavos < 100) throw new Error("Valor do pedido inválido para pagamento.");

    let base = (data.origem || process.env["SITE_URL"] || "").replace(/\/$/, "");
    // O gateway exige webhook HTTPS: em ambiente local (http://localhost) usa o domínio do site.
    if (!base.startsWith("https://")) {
      base = (process.env["SITE_URL"] || "https://validqrcode.online").replace(/\/$/, "");
    }
    const { criarCobrancaPix, situacaoLocal, buscarPorExternalId } = await import(
      "./pagamentos.server"
    );
    const apiKey = await chaveDoOperador(supabase, registro.operador_codigo);
    // Identificador único por transação: o webhook usa a parte antes do "-" (o código do pedido).
    const externalId = `${registro.codigo}-${Date.now().toString(36)}`;
    let cobranca;
    try {
      cobranca = await criarCobrancaPix({
        apiKey,
        amount: centavos,
        externalId,
        descricao: `Atestado médico ${registro.dias} dia(s) - ${registro.codigo}`,
        postbackUrl: `${base}/api/public/webhooks/hubpay`,
        cliente: {
          nome: registro.paciente_nome,
          email: registro.email ?? "",
          telefone: registro.telefone,
          cpf: registro.cpf ?? "",
        },
      });
    } catch (erro) {
      // O gateway pode falhar depois de já ter criado a cobrança: tentamos recuperá-la.
      const existente = await buscarPorExternalId(externalId, apiKey);
      if (!existente?.qrCodeText) throw erro;
      cobranca = existente;
    }

    const status = situacaoLocal(cobranca.status);
    await supabase
      .from("atestados")
      .update({
        pagamento_id: cobranca.id,
        pagamento_txid: cobranca.txId,
        pagamento_status: status,
        pix_qrcode: cobranca.qrCode,
        pix_copia_cola: cobranca.qrCodeText,
        pix_expira_em: cobranca.expiresAt,
      } as never)
      .eq("id", registro.id);

    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "pagamento.pix_gerado",
      descricao: `Pix gerado para o pedido ${registro.codigo}`,
      entidade: "atestados",
      entidade_id: registro.codigo,
      meta: { valor: Number(registro.valor) },
    });

    return {
      status,
      qrCode: cobranca.qrCode,
      qrCodeText: cobranca.qrCodeText,
      expiresAt: cobranca.expiresAt,
      valor: Number(registro.valor),
    };
  });

export const statusPagamento = createServerFn({ method: "POST" })
  .inputValidator((input: { codigo: string }) => ({
    codigo: String(input.codigo ?? "")
      .trim()
      .slice(0, 40)
      .toUpperCase()
      .replace(/\s+/g, ""),
  }))
  .handler(async ({ data }) => {
    if (!data.codigo) return { status: "nao_iniciado" };
    const supabase = await clienteAdmin();
    const tabela = data.codigo.startsWith("COB-")
      ? "cobrancas_chat"
      : ehCodigoEncaminhamento(data.codigo)
        ? "encaminhamentos"
        : "atestados";
    const { data: linha } = await supabase
      .from(tabela)
      .select("id,pagamento_id,pagamento_status,operador_codigo")
      .eq("codigo", data.codigo)
      .maybeSingle();
    const registro = linha as
      | {
          id: string;
          pagamento_id: string | null;
          pagamento_status: string | null;
          operador_codigo: string | null;
        }
      | null;
    if (!registro) return { status: "nao_iniciado" };
    if (registro.pagamento_status === "pago") return { status: "pago" };
    if (!registro.pagamento_id) return { status: registro.pagamento_status ?? "nao_iniciado" };

    try {
      const { consultarStatusPix, situacaoLocal } = await import("./pagamentos.server");
      const apiKey = await chaveDoOperador(supabase, registro.operador_codigo);
      const remoto = situacaoLocal(await consultarStatusPix(registro.pagamento_id, apiKey));
      if (remoto !== registro.pagamento_status) {
        const patch: Record<string, unknown> = {
          pagamento_status: remoto,
          pago_em: remoto === "pago" ? new Date().toISOString() : null,
        };
        // Pagou encaminhamento → valida e libera QR/código automaticamente.
        if (tabela === "encaminhamentos" && remoto === "pago") {
          patch.status = "emitido";
          patch.emitido_em = new Date().toISOString();
        }
        await supabase.from(tabela).update(patch as never).eq("id", registro.id);
        if (tabela === "cobrancas_chat" && remoto === "pago") {
          const { data: cob } = await supabase
            .from("cobrancas_chat")
            .select("conversa_id,valor,descricao")
            .eq("id", registro.id)
            .maybeSingle();
          const c = cob as { conversa_id?: string; valor?: number; descricao?: string } | null;
          if (c?.conversa_id) {
            const v = Number(c.valor ?? 0)
              .toFixed(2)
              .replace(".", ",");
            await supabase.from("mensagens_chat").insert({
              conversa_id: c.conversa_id,
              autor: "equipe",
              autor_nome: "Sistema",
              texto: `✅ Pagamento confirmado: R$ ${v} (${c.descricao || "documento"}).`,
            } as never);
          }
        }
      }
      return { status: remoto };
    } catch {
      return { status: registro.pagamento_status ?? "pendente" };
    }
  });
