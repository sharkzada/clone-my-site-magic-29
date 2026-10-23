import { exigir2fa } from "./exigir-2fa";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirAdmin, exigirEquipe } from "./atestados.server";

export type Operador = {
  id: string;
  nome: string;
  codigo: string;
  regiao: string;
  whatsapp: string;
  ativo: boolean;
  email?: string | null;
  gateway_api_key?: string;
  gateway_webhook_secret?: string;
};

function gerarCodigo() {
  const letras = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < 7; i++) s += letras[Math.floor(Math.random() * letras.length)];
  return s;
}

/** Nunca manda a chave inteira pro navegador — só máscara + últimos 4. */
function mascararSegredo(v: string | null | undefined) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  if (s.length <= 4) return "••••";
  return `${"•".repeat(Math.min(16, Math.max(4, s.length - 4)))}${s.slice(-4)}`;
}

function operadorSemSegredos(op: Operador): Operador {
  return {
    ...op,
    gateway_api_key: mascararSegredo(op.gateway_api_key),
    gateway_webhook_secret: mascararSegredo(op.gateway_webhook_secret),
  };
}

function ehSegredoNovo(v: string) {
  const s = v.trim();
  return Boolean(s) && !s.includes("•");
}

/** Consulta pública: usada pelo link personalizado /consultar/<codigo>. */
export const buscarOperador = createServerFn({ method: "GET" })
  .inputValidator((input: { codigo: string }) => ({
    codigo: String(input.codigo ?? "")
      .trim()
      .slice(0, 24)
      .toLowerCase(),
  }))
  .handler(async ({ data }) => {
    if (!data.codigo) return null;
    const supabase = await clienteAdmin();
    const { data: linha } = await supabase
      .from("operadores")
      .select("id,nome,codigo,regiao,whatsapp,ativo")
      .ilike("codigo", data.codigo)
      .maybeSingle();
    const op = linha as Operador | null;
    if (!op || !op.ativo) return null;
    return op;
  });

/** Única conta autorizada a ver/editar operadores e suas credenciais de recebimento. */
const DONO_OPERADORES = "sonhodecriancafelizzz@gmail.com";

function exigirDono(claims: Record<string, unknown> | undefined) {
  const email = String((claims?.["email"] as string) ?? "").trim().toLowerCase();
  if (email !== DONO_OPERADORES) throw new Error("Acesso restrito ao responsável pelo sistema.");
}

export const listarOperadores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirEquipe(context.supabase, context.userId);
    exigirDono(context.claims as Record<string, unknown>);
    const supabase = await clienteAdmin();
    const { data } = await supabase
      .from("operadores")
      .select("id,nome,codigo,regiao,whatsapp,ativo,email,gateway_api_key,gateway_webhook_secret")
      .order("created_at", { ascending: true });
    return ((data ?? []) as unknown as Operador[]).map(operadorSemSegredos);
  });

export const meuOperador = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirEquipe(context.supabase, context.userId);
    const email = String(
      (context.claims as { email?: string } | null)?.email ?? "",
    ).trim().toLowerCase();
    if (!email) throw new Error("E-mail não identificado na sessão.");
    const supabase = await clienteAdmin();
    const { data: linha } = await supabase
      .from("operadores")
      .select("id,nome,codigo,regiao,whatsapp,ativo,email,gateway_api_key,gateway_webhook_secret")
      .eq("email" as any, email)
      .maybeSingle();
    const op = linha as unknown as Operador | null;
    return op ? operadorSemSegredos(op) : null;
  });

export const salvarOperador = createServerFn({ method: "POST" })
  .middleware([exigir2fa])
  .inputValidator(
    (input: {
      id?: string;
      nome: string;
      regiao?: string;
      whatsapp?: string;
      email?: string;
      ativo?: boolean;
      gateway_api_key?: string;
      gateway_webhook_secret?: string;
    }) => ({
      id: input.id ? String(input.id) : null,
      nome: String(input.nome ?? "").trim().slice(0, 60),
      regiao: String(input.regiao ?? "RJ").toUpperCase().slice(0, 2),
      whatsapp: String(input.whatsapp ?? "").replace(/\D/g, "").slice(0, 15),
      email: String(input.email ?? "").trim().toLowerCase().slice(0, 200),
      ativo: input.ativo !== false,
      gateway_api_key: String(input.gateway_api_key ?? "").trim().slice(0, 400),
      gateway_webhook_secret: String(input.gateway_webhook_secret ?? "").trim().slice(0, 400),
    }),
  )
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    exigirDono(context.claims as Record<string, unknown>);
    if (!data.nome) throw new Error("Informe o nome do operador.");
    const supabase = await clienteAdmin();
    const campos: Record<string, unknown> = {
      nome: data.nome,
      regiao: data.regiao,
      whatsapp: data.whatsapp,
      email: data.email || null,
      ativo: data.ativo,
    };
    // Só grava chave/segredo se veio valor novo (não a máscara ••••xxxx).
    if (ehSegredoNovo(data.gateway_api_key)) campos["gateway_api_key"] = data.gateway_api_key;
    if (ehSegredoNovo(data.gateway_webhook_secret)) {
      campos["gateway_webhook_secret"] = data.gateway_webhook_secret;
    }
    if (data.id) {
      const { error } = await supabase
        .from("operadores")
        .update(campos as never)
        .eq("id", data.id);
      if (error) throw new Error("Não foi possível salvar o operador.");
      return { ok: true };
    }
    const { error } = await supabase
      .from("operadores")
      .insert({ ...campos, codigo: gerarCodigo() } as never);
    if (error) throw new Error("Não foi possível criar o operador.");
    return { ok: true };
  });

export const excluirOperador = createServerFn({ method: "POST" })
  .middleware([exigir2fa])
  .inputValidator((input: { id: string }) => ({ id: String(input.id) }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    exigirDono(context.claims as Record<string, unknown>);
    const supabase = await clienteAdmin();
    const { error } = await supabase.from("operadores").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível excluir o operador.");
    return { ok: true };
  });
