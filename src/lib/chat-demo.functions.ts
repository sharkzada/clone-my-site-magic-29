import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirAdmin } from "./atestados.server";

/**
 * Limpa o histórico de chat (conversas + mensagens + cobranças do chat).
 * Mantém clientes, usuários, atestados, saques, cupons etc.
 * Não recria exemplos de treino.
 */
export const limparChatsECarregarExemplos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const db = await clienteAdmin();

    const { error: delErr } = await db
      .from("conversas")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (delErr) {
      const { error: del2 } = await db.from("conversas").delete().gte("created_at", "1970-01-01");
      if (del2) throw new Error(del2.message || delErr.message);
    }

    return { ok: true as const, exemplos: 0 };
  });
