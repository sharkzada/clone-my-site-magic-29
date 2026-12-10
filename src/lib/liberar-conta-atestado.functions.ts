import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin } from "./atestados.server";
import { emailTecnicoPorTelefone } from "./cliente-convidado";
import { cpfValido } from "./formato";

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

function soDigitos(v: string) {
  return String(v ?? "").replace(/\D/g, "");
}

/**
 * Após Pix confirmado: cria (ou atualiza) conta Auth com senha temporária
 * e vincula o atestado ao usuário, para o paciente baixar no histórico.
 * Sem e-mail no pedido, usa e-mail técnico do telefone.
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
      .select("id, email, telefone, cpf, paciente_nome, cliente_id, pagamento_status")
      .eq("codigo", data.codigo)
      .maybeSingle();
    if (error || !at) throw new Error("Solicitação não encontrada.");

    const emailPedido = String(at.email ?? "").trim().toLowerCase();
    const telefone = String(at.telefone ?? "").trim();
    const emailTecnico = emailTecnicoPorTelefone(telefone);
    const email =
      emailPedido && emailPedido.includes("@") && !emailPedido.endsWith("@cliente.validqrcode.online")
        ? emailPedido
        : emailTecnico;
    const nome = String(at.paciente_nome ?? "").trim() || "Paciente";
    const cpf = String(at.cpf ?? "").trim();
    if (!email) {
      throw new Error("Informe um telefone válido no pedido para liberar o acesso.");
    }

    if (at.pagamento_status !== "pago") {
      throw new Error("Pagamento ainda não confirmado.");
    }

    // Guarda e-mail técnico no pedido se ainda não tinha e-mail real.
    if (!emailPedido && emailTecnico) {
      await supabase.from("atestados").update({ email: emailTecnico } as never).eq("id", at.id);
    }

    const senha = gerarSenhaTemp();
    let userId = at.cliente_id ? String(at.cliente_id) : null;
    let contaNova = false;
    const loginExibido = emailTecnico && email === emailTecnico ? telefone : email;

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
          telefone,
          cpf,
        },
      });
      if (errCreate || !criado.user?.id) {
        throw new Error(errCreate?.message || "Não foi possível criar a conta.");
      }
      userId = criado.user.id;
      contaNova = true;
    } else {
      // Nunca redefine senha de conta já existente nem vincula contas da equipe (evita tomada de conta).
      const { data: papeis } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      if ((papeis ?? []).length > 0) {
        return {
          email: loginExibido,
          senha: "",
          contaNova: false,
          precisaDefinirSenha: true,
          cpf,
          telefone,
          mensagem:
            "Já encontramos pedidos seus neste aparelho. Crie uma senha na tela de cadastro para acessar o histórico.",
        };
      }
    }

    if (!at.cliente_id) {
      await supabase.from("atestados").update({ cliente_id: userId }).eq("id", at.id).is("cliente_id", null);
    }

    // Também vincula outros pedidos órfãos do mesmo CPF/telefone.
    if (userId) {
      const cpfDig = soDigitos(cpf);
      const telDig = soDigitos(telefone);
      if (cpfDig.length === 11 || telDig.length >= 10) {
        const { data: orfaos } = await supabase
          .from("atestados")
          .select("id,cpf,telefone")
          .is("cliente_id", null)
          .limit(40);
        for (const row of orfaos ?? []) {
          const r = row as { id: string; cpf: string | null; telefone: string | null };
          const mesmoCpf = cpfDig.length === 11 && soDigitos(r.cpf ?? "") === cpfDig;
          const mesmoTel = telDig.length >= 10 && soDigitos(r.telefone ?? "").endsWith(telDig.slice(-10));
          if (mesmoCpf || mesmoTel) {
            await supabase.from("atestados").update({ cliente_id: userId } as never).eq("id", r.id);
          }
        }
      }
    }

    return {
      email: loginExibido,
      senha: contaNova ? senha : "",
      contaNova,
      precisaDefinirSenha: !contaNova,
      cpf,
      telefone,
      mensagem: contaNova
        ? "Pagamento ok. Use o telefone (ou e-mail) e a senha abaixo para entrar e baixar o atestado. Se preferir, na próxima vez cadastre uma senha nova na tela de criar conta."
        : "Você já é cliente. Entre na conta e defina/use sua senha para acessar o histórico e baixar o PDF.",
    };
  });

/**
 * Ao criar/entrar na conta: vincula pedidos convidado pelo CPF (e opcionalmente código).
 */
export const reivindicarPedidosConvidado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { cpf?: string; codigo?: string; telefone?: string }) => ({
    cpf: String(input?.cpf ?? "").trim().slice(0, 20),
    codigo: String(input?.codigo ?? "")
      .trim()
      .slice(0, 40)
      .toUpperCase()
      .replace(/\s+/g, ""),
    telefone: String(input?.telefone ?? "").trim().slice(0, 30),
  }))
  .handler(async ({ data, context }) => {
    const supabase = await clienteAdmin();
    const { data: papeis } = await supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if ((papeis ?? []).length) return { vinculados: 0 };

    let vinculados = 0;
    if (data.codigo) {
      const { data: ped } = await supabase
        .from("atestados")
        .select("id,cliente_id")
        .eq("codigo", data.codigo)
        .maybeSingle();
      const p = ped as { id: string; cliente_id: string | null } | null;
      if (p && !p.cliente_id) {
        const { error } = await supabase
          .from("atestados")
          .update({ cliente_id: context.userId } as never)
          .eq("id", p.id)
          .is("cliente_id", null);
        if (!error) vinculados += 1;
      }
    }

    const cpfDig = soDigitos(data.cpf);
    if (cpfDig.length === 11 && cpfValido(data.cpf)) {
      const { data: lista } = await supabase
        .from("atestados")
        .select("id,cpf")
        .is("cliente_id", null)
        .limit(50);
      for (const row of lista ?? []) {
        const r = row as { id: string; cpf: string | null };
        if (soDigitos(r.cpf ?? "") !== cpfDig) continue;
        const { error } = await supabase
          .from("atestados")
          .update({ cliente_id: context.userId } as never)
          .eq("id", r.id)
          .is("cliente_id", null);
        if (!error) vinculados += 1;
      }
    }

    return { vinculados };
  });
