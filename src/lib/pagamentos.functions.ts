import { createServerFn } from "@tanstack/react-start";
import { clienteAdmin } from "./atestados.server";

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
    codigo: String(input.codigo ?? "").trim().slice(0, 16).toUpperCase(),
    origem: String(input.origem ?? "").slice(0, 200),
  }))
  .handler(async ({ data }) => {
    if (!data.codigo) throw new Error("Código do pedido inválido.");
    const supabase = await clienteAdmin();
    const { data: linha } = await supabase
      .from("atestados")
      .select(
        "id,codigo,paciente_nome,email,telefone,cpf,valor,dias,pagamento_id,pagamento_status,pix_qrcode,pix_copia_cola,pix_expira_em,operador_codigo",
      )
      .eq("codigo", data.codigo)
      .maybeSingle();
    const registro = linha as LinhaAtestado | null;
    if (!registro) throw new Error("Pedido não encontrado.");

    const expirado =
      registro.pix_expira_em && new Date(registro.pix_expira_em).getTime() < Date.now();
    if (
      registro.pagamento_id &&
      registro.pix_copia_cola &&
      registro.pagamento_status !== "expirado" &&
      !expirado
    ) {
      return {
        status: registro.pagamento_status ?? "pendente",
        qrCode: registro.pix_qrcode,
        qrCodeText: registro.pix_copia_cola,
        expiresAt: registro.pix_expira_em,
        valor: Number(registro.valor),
      };
    }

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
    let cobranca;
    try {
      cobranca = await criarCobrancaPix({
        apiKey,
        amount: centavos,
        externalId: registro.codigo,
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
      const existente = await buscarPorExternalId(registro.codigo, apiKey);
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
    codigo: String(input.codigo ?? "").trim().slice(0, 16).toUpperCase(),
  }))
  .handler(async ({ data }) => {
    if (!data.codigo) return { status: "nao_iniciado" };
    const supabase = await clienteAdmin();
    const { data: linha } = await supabase
      .from("atestados")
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
        await supabase
          .from("atestados")
          .update({
            pagamento_status: remoto,
            pago_em: remoto === "pago" ? new Date().toISOString() : null,
          } as never)
          .eq("id", registro.id);
      }
      return { status: remoto };
    } catch {
      return { status: registro.pagamento_status ?? "pendente" };
    }
  });
