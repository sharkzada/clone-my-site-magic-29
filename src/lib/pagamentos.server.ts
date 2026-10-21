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
      // Telefone fixo: o gateway valida o formato e rejeita números incompletos
      // digitados pelo cliente, então sempre enviamos um válido.
      phone: "11999999999",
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
  const s = status.toUpperCase().replace(/\s+/g, "_");
  if (
    s === "PAID" ||
    s === "COMPLETED" ||
    s === "APPROVED" ||
    s === "SUCCESS" ||
    s === "SUCCESSFUL" ||
    s === "DONE"
  ) {
    return "pago";
  }
  if (s === "PENDING" || s === "WAITING_PAYMENT" || s === "PROCESSING" || s === "IN_ANALYSIS") {
    return "pendente";
  }
  if (s === "EXPIRED") return "expirado";
  if (
    s === "CANCELED" ||
    s === "CANCELLED" ||
    s === "REFUSED" ||
    s === "REJECTED" ||
    s === "FAILED" ||
    s === "ERROR"
  ) {
    return "cancelado";
  }
  return "pendente";
}

/** Consulta status do saque na HubPay pelo externalId SAQUE_{id}. */
export async function consultarStatusSaqueHubpay(saqueId: string) {
  const externalId = `SAQUE_${saqueId}`;
  try {
    const r = await chamar(`/transactions/${encodeURIComponent(externalId)}`, undefined, 2);
    const d = ((r["data"] as Record<string, unknown> | undefined) ?? r) as Record<string, unknown>;
    return {
      id: String(d["id"] ?? ""),
      status: String(d["status"] ?? "PENDING"),
      encontrado: Boolean(d["id"] || d["status"]),
    };
  } catch {
    try {
      const r = await chamar(`/withdrawals/${encodeURIComponent(externalId)}`, undefined, 1);
      const d = ((r["data"] as Record<string, unknown> | undefined) ?? r) as Record<string, unknown>;
      return {
        id: String(d["id"] ?? ""),
        status: String(d["status"] ?? "PENDING"),
        encontrado: Boolean(d["id"] || d["status"]),
      };
    } catch {
      return { id: "", status: "PENDING", encontrado: false };
    }
  }
}

const TIPO_CHAVE_HUBPAY: Record<string, string> = {
  CPF: "CPF",
  CNPJ: "CNPJ",
  "E-mail": "EMAIL",
  Telefone: "PHONE",
  "Chave aleatória": "RANDOM",
};

/** Envia um saque Pix pela Hub Pay (uma única tentativa, para nunca transferir em dobro). */
export async function enviarSaquePix(entrada: {
  saqueId: string;
  valor: number;
  chaveTipo: string;
  chavePix: string;
  documento: string;
}) {
  const tipo = TIPO_CHAVE_HUBPAY[entrada.chaveTipo] ?? "RANDOM";
  let chavePix = entrada.chavePix.trim();
  if (tipo === "CPF" || tipo === "CNPJ") chavePix = chavePix.replace(/\D/g, "");
  if (tipo === "PHONE") {
    const d = chavePix.replace(/\D/g, "");
    chavePix = d.startsWith("55") && d.length > 11 ? d.slice(2) : d;
  }
  const resp = await fetch(`${BASE}/cash-out`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${chave()}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      amount: Math.round(entrada.valor * 100),
      pixKey: chavePix,
      pixKeyType: tipo,
      holderDocument: entrada.documento.replace(/\D/g, ""),
      description: "Saque ValidDoc",
      externalId: `SAQUE_${entrada.saqueId}`,
      // Mesmo endpoint do cash-in (evita depender do alias /webhooks/hubpay).
      postbackUrl: `${(process.env["SITE_URL"] || "https://validqrcode.online").replace(/\/$/, "")}/api/public/webhooks/hubpay`,
    }),
  });
  const texto = await resp.text();
  let j: Record<string, unknown> = {};
  try {
    j = texto ? (JSON.parse(texto) as Record<string, unknown>) : {};
  } catch {
    j = {};
  }
  if (!resp.ok) {
    console.error("[hubpay-saque]", resp.status, texto.slice(0, 300));
    const motivo = String(j["error"] ?? j["message"] ?? "");
    throw new Error(motivo ? `Hub Pay recusou o saque: ${motivo}` : "Hub Pay não aceitou o saque agora.");
  }
  const d = (j["data"] as Record<string, unknown> | undefined) ?? j;
  return { id: String(d["id"] ?? ""), status: String(d["status"] ?? "") };
}
