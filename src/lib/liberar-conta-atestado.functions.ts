import { createServerFn } from "@tanstack/react-start";
import { clienteAdmin } from "./atestados.server";

function gerarSenhaTemp(): string {
  const base = "Vd";
  const nums = String(Math.floor(100000 + Math.random() * 900000));
  const letras = "abcdefghjkmnpqrstuvwxyz";
  const l1 = letras[Math.floor(Math.random() * letras.length)];
  const l2 = letras[Math.floor(Math.random() * letras.length)];
  return `${base}${nums}${l1}${l2}!`;
}

async function buscarUserIdPorEmail(
  supabase: Awaited<ReturnType<typeof clienteAdmin>>,
  email: string,
): Promise<string | null> {
  const alvo = email.trim().toLowerCase();
  for (let page = 1; page <= 8; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) break;
    const hit = (data?.users ?? []).find((u) => (u.email ?? "").toLowerCase() === alvo);
    if (hit?.id) return hit.id;
    if ((data?.users?.length ?? 0) < 200) break;
  }
  return null;
}

/**
 * Após Pix confirmado: cria (ou atualiza) conta Auth com senha temporária
 * e vincula o atestado ao usuário, para o paciente baixar no histórico.
 */
export const liberarContaAposPagamento = createServerFn({ method: "POST" })
  .inputValidator((input: { codigo: string }) => ({
    codigo: String(input.codigo ?? "")
      .trim()
      .slice(0, 40)
      .toUpperCase()
      .replace(/\s+/g, ""),
  }))
  .handler(async ({ data }) => {
    if (!data.codigo) throw new Error("Código inválido.");
    const supabase = await clienteAdmin();
    const { data: at, error } = await supabase
      .from("atestados")
      .select("id, email, paciente_nome, cliente_id, pagamento_status")
      .eq("codigo", data.codigo)
      .maybeSingle();
    if (error || !at) throw new Error("Solicitação não encontrada.");

    const email = String(at.email ?? "").trim().toLowerCase();
    const nome = String(at.paciente_nome ?? "").trim() || "Paciente";
    if (!email || !email.includes("@")) {
      throw new Error("Informe um e-mail válido no pedido para liberar a conta.");
    }

    if (at.pagamento_status !== "pago") {
      throw new Error("Pagamento ainda não confirmado.");
    }

    const senha = gerarSenhaTemp();
    let userId = at.cliente_id ? String(at.cliente_id) : null;
    let contaNova = false;

    if (!userId) {
      userId = await buscarUserIdPorEmail(supabase, email);
    }

    if (!userId) {
      const { data: criado, error: errCreate } = await supabase.auth.admin.createUser({
        email,
        password: senha,
        email_confirm: true,
        user_metadata: {
          full_name: nome,
          name: nome,
          origem: "pix_atestado",
        },
      });
      if (errCreate || !criado.user?.id) {
        throw new Error(errCreate?.message || "Não foi possível criar a conta.");
      }
      userId = criado.user.id;
      contaNova = true;
    } else {
      const { error: errUp } = await supabase.auth.admin.updateUserById(userId, {
        password: senha,
        email_confirm: true,
        user_metadata: { full_name: nome, name: nome },
      });
      if (errUp) throw new Error(errUp.message || "Não foi possível atualizar a senha.");
    }

    await supabase.from("atestados").update({ cliente_id: userId }).eq("id", at.id);

    return {
      email,
      senha,
      contaNova,
      mensagem:
        "Para adquirir seu atestado médico, basta entrar em sua conta com o e-mail e esta senha. Ao entrar, você será direcionado ao histórico de atestados para visualizar e baixar o PDF.",
    };
  });
