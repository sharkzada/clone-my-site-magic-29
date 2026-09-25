import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirEquipe } from "./atestados.server";

export type PacienteEncontrado = { user_id: string; nome: string; email: string; cpf: string | null };

async function codigoOperador(db: Awaited<ReturnType<typeof clienteAdmin>>, papeis: string[], claims: unknown) {
  if (papeis.includes("admin")) return null;
  const email = String((claims as { email?: string })?.email ?? "").toLowerCase();
  const { data } = await db.from("operadores").select("codigo").eq("email", email).maybeSingle();
  return (data?.codigo as string) ?? null;
}

/** Procura pacientes com conta pelo CPF (usado em atestados anteriores), nome ou e-mail. */
export const buscarPacientes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { termo: string }) => ({ termo: String(input?.termo ?? "").trim().slice(0, 80) }))
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    const db = await clienteAdmin();
    const termo = data.termo;
    if (termo.length < 3) return [] as PacienteEncontrado[];
    const digitos = termo.replace(/\D/g, "");
    const achados = new Map<string, PacienteEncontrado>();

    if (digitos.length >= 6) {
      const { data: at } = await db
        .from("atestados")
        .select("cliente_id,cpf")
        .not("cliente_id", "is", null)
        .ilike("cpf", `%${digitos}%`)
        .limit(20);
      const ids = [...new Set((at ?? []).map((a) => a.cliente_id as string))];
      if (ids.length) {
        const { data: cl } = await db.from("clientes").select("user_id,nome,email").in("user_id", ids);
        for (const c of cl ?? []) {
          achados.set(c.user_id, {
            user_id: c.user_id,
            nome: c.nome ?? "",
            email: c.email ?? "",
            cpf: (at ?? []).find((a) => a.cliente_id === c.user_id)?.cpf ?? null,
          });
        }
      }
    }
    const busca = termo.replace(/[%,()]/g, " ");
    const { data: cl } = await db
      .from("clientes")
      .select("user_id,nome,email")
      .or(`nome.ilike.%${busca}%,email.ilike.%${busca}%`)
      .limit(20);
    for (const c of cl ?? []) {
      if (!achados.has(c.user_id)) achados.set(c.user_id, { user_id: c.user_id, nome: c.nome ?? "", email: c.email ?? "", cpf: null });
    }
    return [...achados.values()].slice(0, 20);
  });

type Modelo = Record<string, string | boolean | string[] | number | null>;

const CAMPOS_MODELO = [
  "titulo", "mostrar_instituicao", "texto_corpo", "rotulo_cid", "texto_local", "mostrar_qr", "qr_titulo",
  "qr_passos", "nota_rodape", "marca_texto", "texto_codigo", "mostrar_codigo", "hospital_nome", "logo_url",
  "medico_nome", "medico_crm", "medico_uf", "assinatura_url", "mostrar_assinatura", "regiao",
];

/** Cria o atestado personalizado e envia para a conta do paciente, avisando pelo chat. */
export const enviarPersonalizado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      clienteId: string;
      paciente: {
        nome: string; cpf: string; nascimento: string; telefone: string; cidade: string; estado: string;
        dias: number; inicio: string; cid: string; emitidoEm: string;
      };
      modelo: Modelo;
      valor: number;
      pago: boolean;
    }) => {
      if (!input?.clienteId) throw new Error("Selecione o paciente.");
      if (!input.paciente?.nome?.trim()) throw new Error("Informe o nome do paciente.");
      const logo = String(input.modelo?.["logo_url"] ?? "");
      if (logo.length > 700_000) throw new Error("A logo é muito grande. Use uma imagem menor.");
      return input;
    },
  )
  .handler(async ({ data, context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const db = await clienteAdmin();
    const operador = await codigoOperador(db, papeis, context.claims);

    const { data: cliente } = await db.from("clientes").select("user_id,nome").eq("user_id", data.clienteId).maybeSingle();
    if (!cliente) throw new Error("Paciente não encontrado.");

    const t = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
    const modelo: Record<string, unknown> = {};
    for (const c of CAMPOS_MODELO) if (c in data.modelo) modelo[c] = data.modelo[c];
    const p = data.paciente;
    const { data: novoModelo, error: eModelo } = await db
      .from("modelos_atestado")
      .insert({
        ...modelo,
        nome: `Personalizado · ${t(p.nome, 60)}`,
        padrao: false,
        visivel: false,
        ordem: 999,
      } as never)
      .select("id")
      .single();
    if (eModelo) throw new Error("Não foi possível salvar o modelo personalizado.");

    const emitido = p.emitidoEm ? new Date(p.emitidoEm) : new Date();
    const pago = data.pago;
    const { data: linha, error } = await db
      .from("atestados")
      .insert({
        paciente_nome: t(p.nome, 120),
        cpf: t(p.cpf, 20).replace(/\D/g, "") || null,
        nascimento: t(p.nascimento, 10) || null,
        telefone: t(p.telefone, 30) || "-",
        cidade: t(p.cidade, 80) || null,
        estado: t(p.estado, 2) || null,
        dias: Math.min(30, Math.max(1, Number(p.dias) || 1)),
        inicio_sintomas: t(p.inicio, 10) || null,
        cid: t(p.cid, 12) || null,
        hospital: t(modelo["hospital_nome"], 120) || null,
        medico_nome: t(modelo["medico_nome"], 120) || null,
        medico_crm: t(modelo["medico_crm"], 30) || null,
        medico_uf: t(modelo["medico_uf"], 2) || null,
        emitido_em: Number.isNaN(emitido.getTime()) ? new Date().toISOString() : emitido.toISOString(),
        data_emissao: (Number.isNaN(emitido.getTime()) ? new Date() : emitido).toISOString().slice(0, 10),
        valor: Math.min(9999, Math.max(0, Number(data.valor) || 0)),
        modelo_id: (novoModelo as { id: string }).id,
        cliente_id: data.clienteId,
        operador_codigo: operador,
        status: "validado",
        validado_em: new Date().toISOString(),
        validado_por: context.userId,
        sintomas: [],
        extras: ["personalizado"],
      } as never)
      .select("id,codigo")
      .single();
    if (error) throw new Error(`Não foi possível criar o atestado. ${error.message}`);
    const codigo = (linha as { codigo: string }).codigo;
    if (pago) {
      await db
        .from("atestados")
        .update({ pagamento_status: "pago", pago_em: new Date().toISOString() } as never)
        .eq("id", (linha as { id: string }).id);
    }

    // Aviso no chat do paciente.
    let { data: conversa } = await db.from("conversas").select("id").eq("cliente_id", data.clienteId).maybeSingle();
    if (!conversa) {
      const { data: nova } = await db
        .from("conversas")
        .insert({ cliente_id: data.clienteId, nome: cliente.nome || t(p.nome, 60), operador_codigo: operador })
        .select("id")
        .single();
      conversa = nova;
    }
    if (conversa) {
      const { data: op } = operador
        ? await db.from("operadores").select("nome").ilike("codigo", operador).maybeSingle()
        : { data: null };
      const texto = pago
        ? `✅ Seu atestado personalizado (código ${codigo}) já está disponível! Abra "Minha conta" → aba "Histórico de atestados" e toque em "Ver / baixar atestado".`
        : `✅ Seu atestado personalizado (código ${codigo}) está pronto! Abra "Minha conta" → aba "Histórico de atestados" e toque em "Pagar agora". Assim que o Pix for confirmado, ele libera para ver e baixar.`;
      await db.from("mensagens_chat").insert({
        conversa_id: conversa.id,
        autor: "equipe",
        autor_nome: (op?.nome as string) ?? "Atendimento",
        texto,
      });
      await db
        .from("conversas")
        .update({ ultima_mensagem_em: new Date().toISOString(), aguardando_atendente: false })
        .eq("id", conversa.id);
    }

    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "atestado.personalizado",
      descricao: `Atestado personalizado ${codigo} enviado para ${p.nome}`,
      entidade: "atestados",
      entidade_id: codigo,
      meta: { operador, pago },
    });
    return { codigo };
  });
