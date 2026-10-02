const BASE = "https://api.hub-pay.one/api/v1";

function chave(apiKey?: string | null) {
  const k = (apiKey ?? "").trim() || process.env["HUBPAY_API_KEY"];
  if (!k) throw new Error("Pagamento indisponível no momento.");
  return k;
}

async function chamar(path: string, init?: RequestInit, tentativas = 3, apiKey?: string | null) {
  let ultimoTexto = "";
  let ultimoStatus = 0;
  for (let i = 0; i < tentativas; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, 700 * i));
    let resp: Response;
    try {
      resp = await fetch(`${BASE}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${chave(apiKey)}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(init?.headers ?? {}),
        },
      });
    } catch (e) {
      ultimoStatus = 0;
      ultimoTexto = String(e);
      continue;
    }
    const texto = await resp.text();
    if (resp.ok) {
      try {
        return (texto ? JSON.parse(texto) : null) as Record<string, unknown>;
      } catch {
        return {} as Record<string, unknown>;
      }
    }
    ultimoStatus = resp.status;
    ultimoTexto = texto;
    console.error("[hubpay]", path, resp.status, texto.slice(0, 300));
    // Só vale a pena repetir em erros temporários do gateway
    if (resp.status < 500 && resp.status !== 429) break;
  }
  console.error("[hubpay-falhou]", path, ultimoStatus, ultimoTexto.slice(0, 300));
  let motivo = "";
  try {
    const j = JSON.parse(ultimoTexto) as Record<string, unknown>;
    motivo = String(j["error"] ?? j["message"] ?? "");
  } catch {
    motivo = "";
  }
  throw new Error(
    motivo
      ? `Não foi possível gerar o Pix: ${motivo}.`
      : "Não foi possível gerar o Pix agora. Tente novamente.",
  );
}

// Busca uma cobrança já criada (usado quando a criação falha por erro temporário)
export async function buscarPorExternalId(
  externalId: string,
  apiKey?: string | null,
): Promise<CobrancaPix | null> {
  try {
    const resp = await fetch(
      `${BASE}/transactions?externalId=${encodeURIComponent(externalId)}`,
      { headers: { Authorization: `Bearer ${chave(apiKey)}`, Accept: "application/json" } },
    );
    if (!resp.ok) return null;
    const bruto = (await resp.json()) as Record<string, unknown>;
    const r = (Array.isArray(bruto["data"]) ? bruto["data"][0] : (bruto["data"] ?? bruto)) as
      | Record<string, unknown>
      | undefined;
    if (!r || !r["id"]) return null;
    const pix = (r["pix"] ?? {}) as Record<string, unknown>;
    return {
      id: String(r["id"]),
      txId: (r["txId"] as string) ?? null,
      status: String(r["status"] ?? "PENDING"),
      qrCode: (pix["qrCode"] as string) ?? null,
      qrCodeText: (pix["qrCodeText"] as string) ?? null,
      expiresAt: (pix["expiresAt"] as string) ?? null,
    };
  } catch {
    return null;
  }
}


export type CobrancaPix = {
  id: string;
  txId: string | null;
  status: string;
  qrCode: string | null;
  qrCodeText: string | null;
  expiresAt: string | null;
};

export async function criarCobrancaPix(entrada: {
  amount: number;
  externalId: string;
  descricao: string;
  postbackUrl: string;
  cliente: { nome: string; email: string; telefone: string; cpf: string };
  apiKey?: string | null;
}): Promise<CobrancaPix> {
  // Garantia extra: o gateway rejeita webhook que não seja HTTPS.
  const postbackUrl = entrada.postbackUrl.startsWith("https://")
    ? entrada.postbackUrl
    : `https://validqrcode.online/api/public/webhooks/hubpay`;
  const documentoBruto = entrada.cliente.cpf.replace(/\D/g, "");
  // Só envia o documento quando tem tamanho válido (11 = CPF, 14 = CNPJ);
  // caso contrário usa um CPF genérico para o gateway não rejeitar a cobrança.
  const documentoValido = documentoBruto.length === 11 || documentoBruto.length === 14;
  const documento = documentoValido ? documentoBruto : "00000000000";
  const body = {
    paymentMethod: "PIX",
    amount: entrada.amount,
    customer: {
      name: entrada.cliente.nome || "Cliente",
      email: entrada.cliente.email || "cliente@validqrcode.online",
      phone: (() => {
        // Gateway exige 10 ou 11 dígitos (DDD + número); remove 55 do país e usa genérico se inválido.
        let t = entrada.cliente.telefone.replace(/\D/g, "");
        if (t.length > 11 && t.startsWith("55")) t = t.slice(2);
        t = t.slice(-11);
        return t.length === 10 || t.length === 11 ? t : "11999999999";
      })(),
      document: {
        type: documento.length > 11 ? "CNPJ" : "CPF",
        number: documento || "00000000000",
      },
    },
    items: [{ title: entrada.descricao.slice(0, 80), unitPrice: entrada.amount, quantity: 1 }],
    pix: { expiresInDays: 1, additionalInfo: `Pedido ${entrada.externalId}` },
    description: entrada.descricao.slice(0, 120),
    postbackUrl,
    externalId: entrada.externalId,
  };
  const r = await chamar("/cash-in", { method: "POST", body: JSON.stringify(body) }, 3, entrada.apiKey);
  const pix = (r["pix"] ?? {}) as Record<string, unknown>;
  return {
    id: String(r["id"] ?? ""),
    txId: (r["txId"] as string) ?? null,
    status: String(r["status"] ?? "PENDING"),
    qrCode: (pix["qrCode"] as string) ?? null,
    qrCodeText: (pix["qrCodeText"] as string) ?? null,
    expiresAt: (pix["expiresAt"] as string) ?? null,
  };
}

export async function consultarStatusPix(id: string, apiKey?: string | null) {
  const r = await chamar(`/transactions/${encodeURIComponent(id)}/status`, undefined, 3, apiKey);
  const dados = (r["data"] ?? r) as Record<string, unknown>;
  return String(dados["status"] ?? "PENDING").toUpperCase();
}

export async function conferirAssinatura(
  rawBody: string,
  assinatura: string | null,
  segredosExtras: string[] = [],
) {
  if (!assinatura) return false;
  const { createHmac, timingSafeEqual } = await import("crypto");
  const segredos = [process.env["HUBPAY_WEBHOOK_SECRET"], ...segredosExtras].filter(
    (s): s is string => !!s && s.trim().length > 0,
  );
  const b = Buffer.from(assinatura.trim());
  return segredos.some((segredo) => {
    const esperado = "sha256=" + createHmac("sha256", segredo).update(rawBody).digest("hex");
    const a = Buffer.from(esperado);
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

export function situacaoLocal(status: string) {
  const s = status.toUpperCase();
  if (s === "PAID" || s === "COMPLETED" || s === "APPROVED") return "pago";
  if (s === "PENDING" || s === "WAITING_PAYMENT") return "pendente";
  if (s === "EXPIRED") return "expirado";
  if (s === "CANCELED" || s === "CANCELLED" || s === "REFUSED" || s === "FAILED") return "cancelado";
  return "pendente";
}
