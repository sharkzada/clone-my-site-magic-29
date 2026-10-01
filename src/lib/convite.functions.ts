import { createServerFn } from "@tanstack/react-start";
import { clienteAdmin } from "./atestados.server";

/** Nome do afiliado para a tela de convite (apenas o primeiro nome, público). */
export const buscarAfiliado = createServerFn({ method: "GET" })
  .inputValidator((input: { ref?: string | null }) => ({
    ref: String(input?.ref ?? "").trim().toUpperCase().slice(0, 12),
  }))
  .handler(async ({ data }) => {
    if (!/^[A-Z0-9]{4,12}$/.test(data.ref)) return { nome: null };
    const supabase = await clienteAdmin();
    const { data: c } = await supabase
      .from("clientes")
      .select("nome,email")
      .eq("codigo_indicacao", data.ref)
      .maybeSingle();
    const cli = c as { nome: string | null; email: string | null } | null;
    const bruto = cli?.nome?.trim() || cli?.email?.split("@")[0] || null;
    if (!bruto) return { nome: null };
    const primeiro = (bruto.split(/\s+/)[0] ?? "").replace(/\s+/g, "");
    return { nome: primeiro ? primeiro.charAt(0).toUpperCase() + primeiro.slice(1).toLowerCase() : null };
  });
