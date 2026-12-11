import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirEquipe } from "./atestados.server";
import { sugerirCid } from "./cid";
import { MEDICO_PADRAO } from "./encaminhamento-tipos";

export type MensagemChat = {
  id: string;
  autor: "paciente" | "equipe";
  autor_nome: string | null;
  texto: string;
  imagem?: string | null;
  anexo?: string | null;
  lida?: boolean;
  lida_paciente?: boolean;
  created_at: string;
};

function limparImagem(v: unknown) {
  const s = String(v ?? "");
  if (!s) return "";
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(s)) throw new Error("Formato de imagem inválido.");
  if (s.length > 1_500_000) throw new Error("Imagem muito grande.");
  return s;
}

function limparAnexoPdf(v: unknown) {
  const s = String(v ?? "");
  if (!s) return "";
  if (!/^data:application\/pdf(;base64)?,/.test(s) && !s.startsWith("data:application/pdf;base64,")) {
    throw new Error("Formato de PDF inválido.");
  }
  if (s.length > 2_500_000) throw new Error("PDF muito grande.");
  return s;
}

export type ConversaResumo = {
  id: string;
  nome: string;
  operador_codigo: string | null;
  ultima_mensagem_em: string;
  ultima: string;
  nao_lidas: number;
  aguardando: boolean;
  atendente_pedido_em: string | null;
  assumida_em: string | null;
  finalizada_em: string | null;
  personalizado: boolean;
  canal: "atestado" | "suporte" | "encaminhamento";
  encaminhamento_id: string | null;
  atestado_id: string | null;
  /** Código do documento ligado (atestado/encaminhamento), quando houver. */
  codigo_doc: string | null;
};

/** Dados que o paciente preencheu antes da médica entrar (CPF etc.). */
export type DadosPacienteChat = {
  codigo: string | null;
  nome: string;
  cpf: string | null;
  telefone: string | null;
  nascimento: string | null;
  cidade: string | null;
  estado: string | null;
  cep: string | null;
  endereco: string | null;
  dias: number | null;
  hospital: string | null;
  problema: string | null;
  sintomas: string[];
  origem: "atestado" | "encaminhamento" | null;
};

async function dadosPacienteDaConversa(
  db: Awaited<ReturnType<typeof clienteAdmin>>,
  conversa: { atestado_id?: string | null; encaminhamento_id?: string | null; nome?: string | null },
): Promise<DadosPacienteChat | null> {
  const vazio = (nome: string): DadosPacienteChat => ({
    codigo: null,
    nome,
    cpf: null,
    telefone: null,
    nascimento: null,
    cidade: null,
    estado: null,
    cep: null,
    endereco: null,
    dias: null,
    hospital: null,
    problema: null,
    sintomas: [],
    origem: null,
  });

  if (conversa.atestado_id) {
    const { data } = await db
      .from("atestados")
      .select(
        "codigo,paciente_nome,cpf,telefone,nascimento,cidade,estado,cep,endereco,dias,hospital,problema,sintomas",
      )
      .eq("id", conversa.atestado_id)
      .maybeSingle();
    if (data) {
      const sintomas = Array.isArray(data.sintomas)
        ? (data.sintomas as string[])
        : typeof data.sintomas === "string"
          ? String(data.sintomas)
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [];
      return {
        codigo: (data.codigo as string) ?? null,
        nome: (data.paciente_nome as string) || conversa.nome || "Paciente",
        cpf: (data.cpf as string) || null,
        telefone: (data.telefone as string) || null,
        nascimento: (data.nascimento as string) || null,
        cidade: (data.cidade as string) || null,
        estado: (data.estado as string) || null,
        cep: (data.cep as string) || null,
        endereco: (data.endereco as string) || null,
        dias: data.dias != null ? Number(data.dias) : null,
        hospital: (data.hospital as string) || null,
        problema: (data.problema as string) || null,
        sintomas,
        origem: "atestado",
      };
    }
  }

  if (conversa.encaminhamento_id) {
    const { data } = await db
      .from("encaminhamentos")
      .select("codigo,paciente_nome,paciente_cpf,telefone,endereco,hospital")
      .eq("id", conversa.encaminhamento_id)
      .maybeSingle();
    if (data) {
      return {
        codigo: (data.codigo as string) ?? null,
        nome: (data.paciente_nome as string) || conversa.nome || "Paciente",
        cpf: (data.paciente_cpf as string) || null,
        telefone: (data.telefone as string) || null,
        nascimento: null,
        cidade: null,
        estado: null,
        cep: null,
        endereco: (data.endereco as string) || null,
        dias: null,
        hospital: (data.hospital as string) || null,
        problema: null,
        sintomas: [],
        origem: "encaminhamento",
      };
    }
  }

  if (conversa.nome) return vazio(String(conversa.nome));
  return null;
}

/** Urgência visual da fila (UraDisk): quanto mais tempo esperando, mais vermelho. */
export function urgenciaFila(atendentePedidoEm: string | null | undefined): "ok" | "atencao" | "urgente" {
  if (!atendentePedidoEm) return "ok";
  const min = (Date.now() - new Date(atendentePedidoEm).getTime()) / 60_000;
  if (min >= 5) return "urgente";
  if (min >= 2) return "atencao";
  return "ok";
}

function normalizarCanal(v: unknown): "atestado" | "suporte" | "encaminhamento" {
  if (v === "suporte") return "suporte";
  if (v === "encaminhamento") return "encaminhamento";
  return "atestado";
}

/** Chat do paciente/afiliado (com conta Google) ou convidado (token guardado no navegador). */
export const chatPaciente = createServerFn({ method: "POST" })
  .inputValidator(
    (input: {
      token: string;
      jwt?: string;
      operador?: string;
      nome?: string;
      texto?: string;
      atendente?: boolean;
      imagem?: string;
      anexo?: string;
      personalizado?: boolean;
      pedido?: Record<string, string>;
      canal?: string;
    }) => ({
      canal: normalizarCanal(input.canal),
      pedido:
        input.pedido && typeof input.pedido === "object"
          ? Object.fromEntries(Object.entries(input.pedido).slice(0, 30).map(([k, val]) => [String(k).slice(0, 30), String(val ?? "").slice(0, 1000)]))
          : null,
      imagem: limparImagem(input.imagem),
      anexo: limparAnexoPdf(input.anexo),
      token: String(input.token ?? "").slice(0, 80),
      jwt: input.jwt ? String(input.jwt) : "",
      operador: String(input.operador ?? "").trim().toLowerCase().slice(0, 24),
      nome: String(input.nome ?? "").trim().slice(0, 60),
      texto: String(input.texto ?? "").trim().slice(0, 2000),
      atendente: input.atendente === true,
      personalizado: input.personalizado === true,
    }),
  )
  .handler(async ({ data }) => {
    const db = await clienteAdmin();
    let clienteId: string | null = null;
    let nome = data.nome;
    if (data.jwt) {
      const { data: u } = await db.auth.getUser(data.jwt);
      if (u.user) {
        clienteId = u.user.id;
        nome ||= (u.user.user_metadata?.["full_name"] as string) || u.user.email || "";
      }
    }
    if (!clienteId && data.token.length < 20) throw new Error("Sessão de chat inválida.");

    const filtro = clienteId ? { col: "cliente_id", val: clienteId } : { col: "token_acesso", val: data.token };
    let { data: conversa } = await db.from("conversas").select("*").eq(filtro.col, filtro.val).eq("canal", data.canal).maybeSingle();

    // Paciente logado que começou o chat como convidado: puxa a conversa (e o pedido) para a conta dele.
    if (clienteId && !conversa && data.token.length >= 20) {
      const { data: convidada } = await db
        .from("conversas")
        .select("*")
        .eq("token_acesso", data.token)
        .eq("canal", data.canal)
        .is("cliente_id", null)
        .maybeSingle();
      if (convidada) {
        await db.from("conversas").update({ cliente_id: clienteId, nome: nome || convidada.nome }).eq("id", convidada.id);
        if (convidada.atestado_id) {
          await db.from("atestados").update({ cliente_id: clienteId } as never).eq("id", convidada.atestado_id).is("cliente_id", null);
          // Usa o nome preenchido no pedido como nome da conta e da conversa.
          const { data: at } = await db
            .from("atestados")
            .select("paciente_nome,email")
            .eq("id", convidada.atestado_id)
            .maybeSingle();
          const nomePedido = String((at as { paciente_nome?: string } | null)?.paciente_nome ?? "").trim().slice(0, 120);
          if (nomePedido) {
            const emailPedido = String((at as { email?: string } | null)?.email ?? "").trim().slice(0, 120);
            await db.from("clientes").update({ nome: nomePedido, ...(emailPedido ? { email: emailPedido } : {}) } as never).eq("user_id", clienteId);
            await db.from("conversas").update({ nome: nomePedido } as never).eq("id", convidada.id);
            conversa = { ...convidada, cliente_id: clienteId, nome: nomePedido };
          } else {
            conversa = { ...convidada, cliente_id: clienteId };
          }
        } else {
          conversa = { ...convidada, cliente_id: clienteId };
        }
      }
    }

    let operador = data.operador;
    if (!operador && clienteId) {
      const { data: at } = await db
        .from("atestados")
        .select("operador_codigo")
        .eq("cliente_id", clienteId)
        .not("operador_codigo", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      operador = (at?.operador_codigo as string) ?? "";
    }

    if (!conversa) {
      if (!data.texto && !data.atendente)
        return { operador: await nomeOperador(db, operador || null), mensagens: [] as MensagemChat[], aguardando: false, pedido: null as { codigo: string; pago: boolean } | null };
      // Entrar na fila = pool livre (sem operador fixo). Referral só gruda se não for pedido de atendente.
      const { data: nova, error } = await db
        .from("conversas")
        .insert({
          ...(clienteId ? { cliente_id: clienteId } : { token_acesso: data.token }),
          nome: nome || "Visitante",
          canal: data.canal,
          operador_codigo: data.atendente ? null : operador || null,
          ...(data.atendente
            ? { aguardando_atendente: true, atendente_pedido_em: new Date().toISOString(), finalizada_em: null }
            : {}),
          ...(data.personalizado ? { personalizado: true } : {}),
        })
        .select("*")
        .single();
      if (error) throw new Error("Não foi possível iniciar o chat.");
      conversa = nova;
    } else if (!data.atendente && !conversa.operador_codigo && operador) {
      await db.from("conversas").update({ operador_codigo: operador }).eq("id", conversa.id);
      conversa.operador_codigo = operador;
    }

    if (data.personalizado && !conversa!.personalizado) {
      await db.from("conversas").update({ personalizado: true }).eq("id", conversa!.id);
      conversa!.personalizado = true;
    }

    // Novo atendimento / suporte: devolve à fila (solta o operador) — estilo UraDisk.
    if (data.atendente) {
      const jaNaFila =
        conversa!.aguardando_atendente && !conversa!.operador_codigo && !(conversa as { finalizada_em?: string | null }).finalizada_em;
      if (!jaNaFila) {
        const agora = new Date().toISOString();
        const patch: Record<string, unknown> = {
          aguardando_atendente: true,
          atendente_pedido_em: agora,
          ultima_mensagem_em: agora,
          operador_codigo: null,
          finalizada_em: null,
          assumida_em: null,
        };
        const { error: eFila } = await db.from("conversas").update(patch as never).eq("id", conversa!.id);
        if (eFila && /finalizada_em|assumida_em|column/i.test(eFila.message)) {
          await db
            .from("conversas")
            .update({
              aguardando_atendente: true,
              atendente_pedido_em: agora,
              ultima_mensagem_em: agora,
              operador_codigo: null,
            } as never)
            .eq("id", conversa!.id);
        }
        conversa!.aguardando_atendente = true;
        conversa!.operador_codigo = null;
      }
    }

    if (data.pedido && data.canal === "atestado") {
      const id = await criarPedidoDoChat(db, data.pedido, conversa!, clienteId);
      if (id) conversa!.atestado_id = id;
    }

    // Liga o encaminhamento ao chat (pedido via bot / prévia + Pix).
    if (data.canal === "encaminhamento" && conversa) {
      let encId = (conversa as { encaminhamento_id?: string | null }).encaminhamento_id ?? null;
      if (!encId && clienteId) {
        // 1) Pedido deste usuário ainda sem conversa
        const { data: enc } = await db
          .from("encaminhamentos")
          .select("id")
          .eq("cliente_id", clienteId)
          .is("conversa_id", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        encId = (enc as { id: string } | null)?.id ?? null;
        // 2) Já ligado a esta conversa pelo criarEncaminhamento
        if (!encId) {
          const { data: ligado } = await db
            .from("encaminhamentos")
            .select("id")
            .eq("conversa_id", conversa.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          encId = (ligado as { id: string } | null)?.id ?? null;
        }
        // 3) Último do usuário (mesmo já com conversa_id)
        if (!encId) {
          const { data: ultimo } = await db
            .from("encaminhamentos")
            .select("id")
            .eq("cliente_id", clienteId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          encId = (ultimo as { id: string } | null)?.id ?? null;
        }
      }
      if (encId) {
        await db
          .from("encaminhamentos")
          .update({ conversa_id: conversa.id, ...(clienteId ? { cliente_id: clienteId } : {}) } as never)
          .eq("id", encId);
        await db
          .from("conversas")
          .update({ encaminhamento_id: encId } as never)
          .eq("id", conversa.id);
        (conversa as { encaminhamento_id?: string | null }).encaminhamento_id = encId;
      }
    }

    if (data.texto || data.imagem || data.anexo) {
      const linhaMsg: Record<string, unknown> = {
        conversa_id: conversa!.id,
        autor: "paciente",
        autor_nome: conversa!.nome,
        texto: data.texto || (data.anexo ? "📄 Documento PDF" : ""),
        imagem: data.imagem || null,
      };
      if (data.anexo) linhaMsg.anexo = data.anexo;
      const { error } = await db.from("mensagens_chat").insert(linhaMsg as never);
      if (error) {
        if (data.anexo && /anexo|column|does not exist/i.test(error.message)) {
          throw new Error("Rode a migration 0019_chat_pdf_historico no Supabase para enviar PDF.");
        }
        throw new Error("Não foi possível enviar a mensagem.");
      }
      await db.from("conversas").update({ ultima_mensagem_em: new Date().toISOString() }).eq("id", conversa!.id);
    }

    // Marca as mensagens da equipe como vistas pelo paciente (✓✓ azul no painel).
    await db
      .from("mensagens_chat")
      .update({ lida_paciente: true })
      .eq("conversa_id", conversa!.id)
      .eq("autor", "equipe")
      .eq("lida_paciente", false);
    const { data: msgs } = await db
      .from("mensagens_chat")
      .select("id,autor,autor_nome,texto,imagem,anexo,lida,lida_paciente,created_at")
      .eq("conversa_id", conversa!.id)
      .order("created_at", { ascending: true })
      .limit(300);
    const { cobrancasPendentesDaConversa } = await import("./cobrancas-chat.functions");
    return {
      operador: await nomeOperador(db, conversa!.operador_codigo),
      mensagens: (msgs ?? []) as unknown as MensagemChat[],
      aguardando: Boolean(conversa!.aguardando_atendente),
      pedido: await pedidoDaConversa(db, conversa!.atestado_id as string | null),
      encaminhamento: await encaminhamentoDaConversa(
        db,
        (conversa as { encaminhamento_id?: string | null }).encaminhamento_id ?? null,
      ),
      cobrancas: await cobrancasPendentesDaConversa(db, conversa!.id as string),
    };
  });

async function pedidoDaConversa(db: Awaited<ReturnType<typeof clienteAdmin>>, id: string | null) {
  if (!id) return null;
  const { data } = await db
    .from("atestados")
    .select("codigo,pagamento_status,status")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const pago =
    data.pagamento_status === "pago" || (data as { status?: string }).status === "validado";
  return { codigo: data.codigo as string, pago };
}

async function encaminhamentoDaConversa(
  db: Awaited<ReturnType<typeof clienteAdmin>>,
  id: string | null,
) {
  if (!id) return null;
  const { data } = await db
    .from("encaminhamentos")
    .select("codigo,pagamento_status,status,paciente_nome,texto_declaracao")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const pago = data.pagamento_status === "pago";
  const validado = data.status === "emitido";
  const temTexto = Boolean(String(data.texto_declaracao ?? "").trim());
  // Só libera card (prévia + Pix) depois que a médica preencheu o texto — ou se já pagou/validou.
  if (!temTexto && !pago && !validado) return null;
  return {
    codigo: data.codigo as string,
    pago,
    validado,
    paciente_nome: (data.paciente_nome as string) || "",
  };
}

async function criarPedidoDoChat(
  db: Awaited<ReturnType<typeof clienteAdmin>>,
  p: Record<string, string>,
  conversa: any,
  clienteId: string | null,
) {
  const v = (k: string, max = 200) => {
    const s = String(p[k] ?? "").trim();
    return s && s !== "—" ? s.slice(0, max) : null;
  };
  const dias = Math.min(30, Math.max(1, parseInt(v("dias") ?? "1", 10) || 1));
  const { data: preco } = await db.from("precos_dias").select("preco").eq("dias", dias).maybeSingle();
  const nascRaw = v("nascimento") ?? "";
  const nascBr = nascRaw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const nascIso = nascRaw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const nascimento = nascBr ? `${nascBr[3]}-${nascBr[2]}-${nascBr[1]}` : nascIso ? `${nascIso[1]}-${nascIso[2]}-${nascIso[3]}` : null;
  const inicioMap: Record<string, number> = { Hoje: 0, Ontem: 1, "Há 2 dias": 2, "Há 3 dias ou mais": 3 };
  const ini = inicioMap[v("inicio") ?? ""];
  const inicio = ini === undefined ? null : new Date(Date.now() - ini * 86400000).toISOString().slice(0, 10);
  const cid = v("cidade") ?? "";
  const m = cid.match(/^(.*)\s-\s([A-Za-z]{2})$/);
  const extrasDetalhe = [v("finalidade") && `Para: ${v("finalidade")}`, v("descricao") && `Pedido: ${v("descricao")}`, v("detalhes")]
    .filter(Boolean)
    .join("\n");
  const sintomasArr = (v("sintomas") ?? "").split(",").map((s) => s.trim()).filter((s) => s && s !== "—").slice(0, 30);
  const cidSugerido = sugerirCid(v("problema", 80), sintomasArr, extrasDetalhe || null);
  const { data: novo, error } = await db
    .from("atestados")
    .insert({
      paciente_nome: v("nome", 120) ?? conversa.nome ?? "Paciente",
      cpf: v("cpf", 20),
      telefone: v("telefone", 30) ?? "-",
      nascimento,
      cep: v("cep", 12),
      endereco: null,
      cidade: m ? m[1]!.slice(0, 80) : cid.slice(0, 80) || null,
      estado: m ? m[2]!.toUpperCase() : null,
      problema: v("problema", 80),
      diagnostico_previo: v("diagnostico", 20),
      sintomas: sintomasArr,
      cid: cidSugerido,
      detalhes: extrasDetalhe || null,
      inicio_sintomas: inicio,
      dias,
      hospital: v("hospital", 120),
      valor: Number(preco?.preco ?? 0),
      operador_codigo: conversa.operador_codigo || null,
      cliente_id: clienteId,
      emitido_em: new Date().toISOString(),
      ...(await medicoDoCodigoOperador(db, conversa.operador_codigo || null)),
    } as never)
    .select("id")
    .single();
  if (error || !novo) throw new Error(`Não foi possível registrar o pedido: ${error?.message ?? "erro desconhecido"}`);
  const id = (novo as { id: string }).id;
  await db.from("conversas").update({ atestado_id: id } as never).eq("id", conversa.id);
  return id;
}

async function nomeOperador(db: Awaited<ReturnType<typeof clienteAdmin>>, codigo: string | null) {
  if (!codigo) return null;
  const { data } = await db.from("operadores").select("nome").ilike("codigo", codigo).maybeSingle();
  return (data?.nome as string) ?? null;
}

async function medicoDoCodigoOperador(
  db: Awaited<ReturnType<typeof clienteAdmin>>,
  codigo: string | null,
) {
  const { medicoPorEmailOperador } = await import("./medico-operador");
  if (codigo) {
    const { data } = await db.from("operadores").select("email").ilike("codigo", codigo).maybeSingle();
    const med = medicoPorEmailOperador((data as { email?: string } | null)?.email);
    if (med) return med;
  }
  return {
    medico_nome: MEDICO_PADRAO.medico_nome,
    medico_crm: MEDICO_PADRAO.medico_crm,
    medico_uf: MEDICO_PADRAO.medico_uf,
  };
}

async function escopoEquipe(context: { supabase: any; userId: string; claims: unknown }) {
  const papeis = await exigirEquipe(context.supabase, context.userId);
  const db = await clienteAdmin();
  const { codigosEscopoOperador } = await import("./atestados.server");
  const codigos = (await codigosEscopoOperador(papeis, context.claims, context.userId)).filter(
    (c) => !c.startsWith("__"),
  );
  const meu = codigos[0] ?? null;
  // Admin / operador: fila livre + chats dos códigos do mesmo WhatsApp compartilhado.
  if (papeis.includes("admin"))
    return {
      db,
      codigo: meu,
      codigos,
      responsavel: meu || "admin",
      ehAdmin: true as const,
    };
  if (!meu) throw new Error("Seu usuário não está vinculado a um operador.");
  return {
    db,
    codigo: meu,
    codigos,
    responsavel: meu,
    ehAdmin: false as const,
  };
}

/** Filtro PostgREST: chats da fila livre + qualquer código do pool compartilhado. */
function filtroConversasDoEscopo(codigos: string[], codigo?: string | null) {
  const lista = [...new Set([...(codigos ?? []), ...(codigo ? [codigo] : [])])]
    .map((c) => c.trim().toLowerCase())
    .filter((c) => c && !c.startsWith("__"));
  if (!lista.length) return "operador_codigo.is.null";
  const proprios = lista.map((c) => `operador_codigo.ilike.${c}`).join(",");
  return `${proprios},operador_codigo.is.null`;
}

function codigoNoPool(dono: string | null | undefined, codigos: string[], codigo?: string | null) {
  const d = String(dono ?? "")
    .trim()
    .toLowerCase();
  if (!d) return false;
  const lista = [...codigos, ...(codigo ? [codigo] : [])].map((c) => c.trim().toLowerCase());
  return lista.includes(d);
}

export const listarConversas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { incluirFinalizadas?: boolean; busca?: string } = {}) => ({
    incluirFinalizadas: input?.incluirFinalizadas === true,
    busca: String(input?.busca ?? "")
      .trim()
      .slice(0, 80),
  }))
  .handler(async ({ data, context }) => {
    const { db, codigo, codigos } = await escopoEquipe(context);
    const termo = data.busca;
    const buscando = termo.length >= 2;

    // Remove conversas de treino [EXEMPLO] (não entram mais na fila).
    await db.from("conversas").delete().ilike("nome", "[EXEMPLO]%");

    let q = db
      .from("conversas")
      .select("*")
      .order("ultima_mensagem_em", { ascending: false })
      .limit(buscando ? 400 : 200);
    // Fila livre + chats do pool (Ana Clara ↔ sonhodecriança no mesmo WPP).
    q = q.or(filtroConversasDoEscopo(codigos, codigo));
    const { data: conversasBrutas } = await q;
    const conversas = (conversasBrutas ?? []).filter(
      (c) => !String(c.nome ?? "").toUpperCase().startsWith("[EXEMPLO]"),
    );

    // Localiza conversas pelo código/nome do documento ligado (atestado ou encaminhamento).
    const idsAtestadoBusca = new Set<string>();
    const idsEncBusca = new Set<string>();
    const codigoPorAtestado = new Map<string, string>();
    const codigoPorEnc = new Map<string, string>();
    const safe = termo.replace(/[%_,()"]/g, "").replace(/\s+/g, " ").trim();
    const like = `%${safe}%`;
    // Aspas: PostgREST quebra em espaços se o valor do .or() não for citado.
    const likeOr = `"%${safe}%"`;

    if (buscando && safe.length >= 2) {
      const [{ data: ats }, { data: encs }] = await Promise.all([
        db
          .from("atestados")
          .select("id,codigo,paciente_nome")
          .or(`codigo.ilike.${likeOr},paciente_nome.ilike.${likeOr}`)
          .limit(80),
        db
          .from("encaminhamentos")
          .select("id,codigo,paciente_nome")
          .or(`codigo.ilike.${likeOr},paciente_nome.ilike.${likeOr}`)
          .limit(80),
      ]);
      for (const a of ats ?? []) {
        idsAtestadoBusca.add(a.id as string);
        if (a.codigo) codigoPorAtestado.set(a.id as string, String(a.codigo));
      }
      for (const e of encs ?? []) {
        idsEncBusca.add(e.id as string);
        if (e.codigo) codigoPorEnc.set(e.id as string, String(e.codigo));
      }
    } else {
      // Enriquecimento leve: códigos dos docs ligados às conversas da lista.
      const atIds = conversas
        .map((c) => (c as { atestado_id?: string | null }).atestado_id)
        .filter(Boolean) as string[];
      const encIds = conversas
        .map((c) => (c as { encaminhamento_id?: string | null }).encaminhamento_id)
        .filter(Boolean) as string[];
      if (atIds.length) {
        const { data: ats } = await db.from("atestados").select("id,codigo").in("id", atIds);
        for (const a of ats ?? []) {
          if (a.codigo) codigoPorAtestado.set(a.id as string, String(a.codigo));
        }
      }
      if (encIds.length) {
        const { data: encs } = await db.from("encaminhamentos").select("id,codigo").in("id", encIds);
        for (const e of encs ?? []) {
          if (e.codigo) codigoPorEnc.set(e.id as string, String(e.codigo));
        }
      }
    }

    let conversasBase = conversas;
    if (buscando && safe.length >= 2) {
      const t = safe.toLowerCase();
      conversasBase = conversasBase.filter((c) => {
        const nome = String(c.nome ?? "").toLowerCase();
        const atId = ((c as { atestado_id?: string | null }).atestado_id as string) ?? "";
        const encId = ((c as { encaminhamento_id?: string | null }).encaminhamento_id as string) ?? "";
        return (
          nome.includes(t) ||
          (atId && idsAtestadoBusca.has(atId)) ||
          (encId && idsEncBusca.has(encId))
        );
      });

      // Busca direta por nome (além do lote recente) + docs ligados.
      const idsJa = new Set(conversasBase.map((c) => c.id as string));
      let nomeQ = db.from("conversas").select("*").ilike("nome", like).limit(50);
      nomeQ = nomeQ.or(filtroConversasDoEscopo(codigos, codigo));
      const { data: porNome } = await nomeQ;
      for (const c of porNome ?? []) {
        if (!idsJa.has(c.id as string)) {
          conversasBase.push(c);
          idsJa.add(c.id as string);
        }
      }

      const idsAt = [...idsAtestadoBusca];
      const idsEn = [...idsEncBusca];
      if (idsAt.length || idsEn.length) {
        let extraQ = db.from("conversas").select("*").limit(100);
        extraQ = extraQ.or(filtroConversasDoEscopo(codigos, codigo));
        const filtros: string[] = [];
        if (idsAt.length) filtros.push(`atestado_id.in.(${idsAt.join(",")})`);
        if (idsEn.length) filtros.push(`encaminhamento_id.in.(${idsEn.join(",")})`);
        if (filtros.length) {
          const { data: extras } = await extraQ.or(filtros.join(","));
          for (const c of extras ?? []) {
            if (!idsJa.has(c.id as string)) {
              conversasBase.push(c);
              idsJa.add(c.id as string);
            }
          }
        }
      }

      // Códigos dos docs das conversas achadas que ainda não tinham mapa.
      const atFalta = conversasBase
        .map((c) => (c as { atestado_id?: string | null }).atestado_id)
        .filter((id): id is string => Boolean(id) && !codigoPorAtestado.has(id));
      const encFalta = conversasBase
        .map((c) => (c as { encaminhamento_id?: string | null }).encaminhamento_id)
        .filter((id): id is string => Boolean(id) && !codigoPorEnc.has(id));
      if (atFalta.length) {
        const { data: ats } = await db.from("atestados").select("id,codigo").in("id", atFalta);
        for (const a of ats ?? []) {
          if (a.codigo) codigoPorAtestado.set(a.id as string, String(a.codigo));
        }
      }
      if (encFalta.length) {
        const { data: encs } = await db.from("encaminhamentos").select("id,codigo").in("id", encFalta);
        for (const e of encs ?? []) {
          if (e.codigo) codigoPorEnc.set(e.id as string, String(e.codigo));
        }
      }
    }

    const ids = conversasBase.map((c) => c.id as string);
    const { data: msgs } = ids.length
      ? await db
          .from("mensagens_chat")
          .select("conversa_id,autor,texto,lida,created_at")
          .in("conversa_id", ids)
          .order("created_at", { ascending: false })
          .limit(2000)
      : { data: [] as any[] };
    const lista = conversasBase.map((c) => {
      const lista = (msgs ?? []).filter((m) => m.conversa_id === c.id);
      const finalizadaEm = ((c as { finalizada_em?: string | null }).finalizada_em as string) ?? null;
      const atId = ((c as { atestado_id?: string | null }).atestado_id as string) ?? null;
      const encId = ((c as { encaminhamento_id?: string | null }).encaminhamento_id as string) ?? null;
      return {
        id: c.id as string,
        nome: c.nome as string,
        operador_codigo: c.operador_codigo as string | null,
        ultima_mensagem_em: c.ultima_mensagem_em as string,
        ultima: lista[0]?.texto || (lista[0] ? "📷 Foto" : ""),
        nao_lidas: lista.filter((m) => m.autor === "paciente" && !m.lida).length,
        aguardando: Boolean(c.aguardando_atendente) && !finalizadaEm,
        atendente_pedido_em: (c.atendente_pedido_em as string | null) ?? null,
        assumida_em: ((c as { assumida_em?: string | null }).assumida_em as string) ?? null,
        finalizada_em: finalizadaEm,
        personalizado: Boolean(c.personalizado),
        canal: normalizarCanal((c as { canal?: string }).canal),
        encaminhamento_id: encId,
        atestado_id: atId,
        codigo_doc:
          (atId ? codigoPorAtestado.get(atId) : null) ??
          (encId ? codigoPorEnc.get(encId) : null) ??
          null,
      } satisfies ConversaResumo;
    });
    const filtrada =
      data.incluirFinalizadas || buscando
        ? lista
        : lista.filter((c) => !c.finalizada_em || c.aguardando);
    return filtrada.sort((a, b) => {
      if (a.aguardando !== b.aguardando) return Number(b.aguardando) - Number(a.aguardando);
      if (a.aguardando && b.aguardando) {
        return String(a.atendente_pedido_em ?? "").localeCompare(String(b.atendente_pedido_em ?? ""));
      }
      return String(b.ultima_mensagem_em).localeCompare(String(a.ultima_mensagem_em));
    });
  });

export const assumirConversa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversaId: string }) => ({ conversaId: String(input.conversaId) }))
  .handler(async ({ data, context }) => {
    const { db, codigo, codigos, responsavel } = await escopoEquipe(context);
    const { data: conversa } = await db.from("conversas").select("*").eq("id", data.conversaId).maybeSingle();
    if (!conversa) throw new Error("Conversa não encontrada.");
    if ((conversa as { finalizada_em?: string | null }).finalizada_em) {
      throw new Error("Este atendimento já foi finalizado. O paciente precisa solicitar de novo.");
    }
    if (conversa.operador_codigo) {
      if (codigoNoPool(conversa.operador_codigo, codigos, codigo)) return { ok: true };
      if (!codigo) return { ok: true }; // admin sem perfil de operador
      throw new Error("Esta conversa já foi assumida por outro operador.");
    }
    const agora = new Date().toISOString();
    const patchCheio = {
      operador_codigo: responsavel,
      aguardando_atendente: false,
      assumida_em: agora,
      finalizada_em: null,
    };
    // Assume de forma atômica: só grava se ainda estiver livre.
    let { data: atualizada, error } = await db
      .from("conversas")
      .update(patchCheio as never)
      .eq("id", conversa.id)
      .is("operador_codigo", null)
      .select("id");
    if (error && /assumida_em|finalizada_em|column/i.test(error.message)) {
      const retry = await db
        .from("conversas")
        .update({ operador_codigo: responsavel, aguardando_atendente: false } as never)
        .eq("id", conversa.id)
        .is("operador_codigo", null)
        .select("id");
      atualizada = retry.data;
    }
    if (!atualizada?.length) throw new Error("Esta conversa já foi assumida por outro operador.");
    if (conversa.atestado_id) {
      await db
        .from("atestados")
        .update({ operador_codigo: responsavel.toLowerCase() } as never)
        .eq("id", conversa.atestado_id)
        .is("operador_codigo", null);
    }
    return { ok: true };
  });

/** Fecha o atendimento: some da fila ativa; paciente solicita de novo pela conta se precisar. */
/** Lista operadores ativos para o seletor de encaminhamento de chat. */
export const listarOperadoresChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db, codigo } = await escopoEquipe(context);
    const { data } = await db
      .from("operadores")
      .select("codigo,nome")
      .eq("ativo", true)
      .order("nome", { ascending: true });
    return ((data ?? []) as { codigo: string; nome: string }[])
      .filter((o) => o.codigo && (!codigo || o.codigo.toLowerCase() !== codigo.toLowerCase()))
      .map((o) => ({ codigo: o.codigo, nome: o.nome || o.codigo }));
  });

/** Passa a conversa para outro operador (some da sua lista e aparece na dele). */
export const transferirConversa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversaId: string; operadorCodigo: string }) => ({
    conversaId: String(input.conversaId),
    operadorCodigo: String(input.operadorCodigo ?? "")
      .trim()
      .toLowerCase()
      .slice(0, 24),
  }))
  .handler(async ({ data, context }) => {
    const { db, codigo, codigos, responsavel } = await escopoEquipe(context);
    if (!data.operadorCodigo) throw new Error("Escolha um operador.");
    const { data: conversa } = await db.from("conversas").select("*").eq("id", data.conversaId).maybeSingle();
    if (!conversa) throw new Error("Conversa não encontrada.");
    if ((conversa as { finalizada_em?: string | null }).finalizada_em) {
      throw new Error("Atendimento já finalizado.");
    }
    const dono = (conversa.operador_codigo as string | null) ?? null;
    if (dono && codigo && !codigoNoPool(dono, codigos, codigo)) {
      throw new Error("Só quem está com o chat pode encaminhar.");
    }
    if (!dono && !codigo && responsavel === "admin") {
      // admin sem perfil ainda pode transferir da fila
    } else if (!dono) {
      // precisa assumir antes, ou transferimos direto da fila
    }
    const { data: alvo } = await db
      .from("operadores")
      .select("codigo,nome,ativo")
      .ilike("codigo", data.operadorCodigo)
      .maybeSingle();
    if (!alvo || !(alvo as { ativo?: boolean }).ativo) {
      throw new Error("Operador de destino não encontrado ou inativo.");
    }
    const destCodigo = String(alvo.codigo);
    const destNome = String(alvo.nome || destCodigo);
    const agora = new Date().toISOString();
    const { error } = await db
      .from("conversas")
      .update({
        operador_codigo: destCodigo,
        aguardando_atendente: false,
        assumida_em: agora,
        finalizada_em: null,
        ultima_mensagem_em: agora,
      } as never)
      .eq("id", conversa.id);
    if (error) throw new Error(error.message);
    const de = await nomeOperador(db, responsavel);
    await db.from("mensagens_chat").insert({
      conversa_id: conversa.id,
      autor: "equipe",
      autor_nome: "Sistema",
      texto: `Conversa encaminhada para ${destNome}${de ? ` por ${de}` : ""}.`,
    } as never);
    if (conversa.atestado_id) {
      await db
        .from("atestados")
        .update({ operador_codigo: destCodigo.toLowerCase() } as never)
        .eq("id", conversa.atestado_id);
    }
    return { ok: true };
  });

export const finalizarConversa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversaId: string }) => ({ conversaId: String(input.conversaId) }))
  .handler(async ({ data, context }) => {
    const { db, codigo, codigos, responsavel } = await escopoEquipe(context);
    const { data: conversa } = await db.from("conversas").select("*").eq("id", data.conversaId).maybeSingle();
    if (!conversa) throw new Error("Conversa não encontrada.");
    if (
      codigo &&
      conversa.operador_codigo &&
      !codigoNoPool(conversa.operador_codigo, codigos, codigo)
    ) {
      throw new Error("Só quem assumiu o chat pode finalizar.");
    }
    const agora = new Date().toISOString();
    const patch = {
      aguardando_atendente: false,
      finalizada_em: agora,
      operador_codigo: conversa.operador_codigo || responsavel,
    };
    const { error } = await db.from("conversas").update(patch as never).eq("id", conversa.id);
    if (error && /finalizada_em|column/i.test(error.message)) {
      await db
        .from("conversas")
        .update({ aguardando_atendente: false } as never)
        .eq("id", conversa.id);
      throw new Error("Rode a migration 0017_fila_uradisk no Supabase para ativar Finalizar.");
    }
    if (error) throw new Error(error.message);
    await db.from("mensagens_chat").insert({
      conversa_id: conversa.id,
      autor: "equipe",
      autor_nome: "Sistema",
      texto: "Atendimento finalizado. Se precisar de algo, solicite um novo atendimento na sua conta.",
    } as never);

    // Pedidos/documentos do chat ficam só no painel da equipe — não poluem o histórico do paciente.

    return { ok: true };
  });

export const mensagensEquipe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversaId: string; texto?: string; imagem?: string; anexo?: string }) => ({
    imagem: limparImagem(input.imagem),
    anexo: limparAnexoPdf(input.anexo),
    conversaId: String(input.conversaId),
    texto: String(input.texto ?? "").trim().slice(0, 2000),
  }))
  .handler(async ({ data, context }) => {
    const { db, codigo, codigos, responsavel } = await escopoEquipe(context);
    const { data: conversa } = await db.from("conversas").select("*").eq("id", data.conversaId).maybeSingle();
    if (!conversa) throw new Error("Conversa não encontrada.");
    if (
      codigo &&
      conversa.operador_codigo &&
      !codigoNoPool(conversa.operador_codigo, codigos, codigo)
    )
      throw new Error("Esta conversa já foi assumida por outro operador.");
    const souDono =
      !codigo ||
      !conversa.operador_codigo ||
      codigoNoPool(conversa.operador_codigo, codigos, codigo);

    if (data.texto || data.imagem || data.anexo) {
      if (!souDono) throw new Error("Esta conversa já foi assumida por outro operador.");
      const nome = codigo ? await nomeOperador(db, codigo) : "Atendimento";
      const linhaMsg: Record<string, unknown> = {
        conversa_id: conversa.id,
        autor: "equipe",
        autor_nome: nome,
        texto: data.texto || (data.anexo ? "📄 Documento PDF" : ""),
        imagem: data.imagem || null,
      };
      if (data.anexo) linhaMsg.anexo = data.anexo;
      const { error: eMsg } = await db.from("mensagens_chat").insert(linhaMsg as never);
      if (eMsg) {
        if (data.anexo && /anexo|column|does not exist/i.test(eMsg.message)) {
          throw new Error("Rode a migration 0019_chat_pdf_historico no Supabase para enviar PDF.");
        }
        throw new Error(eMsg.message);
      }
      const agora = new Date().toISOString();
      const patch: Record<string, unknown> = {
        ultima_mensagem_em: agora,
        aguardando_atendente: false,
        finalizada_em: null,
        ...(!conversa.operador_codigo
          ? { operador_codigo: responsavel, assumida_em: agora }
          : {}),
      };
      const { error: eUp } = await db.from("conversas").update(patch as never).eq("id", conversa.id);
      if (eUp && /assumida_em|finalizada_em|column/i.test(eUp.message)) {
        await db
          .from("conversas")
          .update({
            ultima_mensagem_em: agora,
            aguardando_atendente: false,
            ...(!conversa.operador_codigo ? { operador_codigo: responsavel } : {}),
          } as never)
          .eq("id", conversa.id);
      }
      if (!conversa.operador_codigo && conversa.atestado_id) {
        await db
          .from("atestados")
          .update({ operador_codigo: responsavel.toLowerCase() } as never)
          .eq("id", conversa.atestado_id)
          .is("operador_codigo", null);
      }
      conversa.operador_codigo = conversa.operador_codigo || responsavel;
    }

    // Só marca como lida quem já assumiu o chat (evita “sumir” da fila ao só olhar).
    if (conversa.operador_codigo && souDono) {
      await db
        .from("mensagens_chat")
        .update({ lida: true })
        .eq("conversa_id", conversa.id)
        .eq("autor", "paciente")
        .eq("lida", false);
    }

    let msgsQuery = await db
      .from("mensagens_chat")
      .select("id,autor,autor_nome,texto,imagem,anexo,lida,lida_paciente,created_at")
      .eq("conversa_id", conversa.id)
      .order("created_at", { ascending: true })
      .limit(500);
    if (msgsQuery.error && /anexo|column/i.test(msgsQuery.error.message)) {
      msgsQuery = await db
        .from("mensagens_chat")
        .select("id,autor,autor_nome,texto,imagem,lida,lida_paciente,created_at")
        .eq("conversa_id", conversa.id)
        .order("created_at", { ascending: true })
        .limit(500);
    }
    const msgs = msgsQuery.data;
    const dadosPaciente = await dadosPacienteDaConversa(db, conversa);
    return {
      nome: conversa.nome as string,
      operador_codigo: (conversa.operador_codigo as string) ?? null,
      mensagens: (msgs ?? []) as unknown as MensagemChat[],
      dadosPaciente,
    };
  });
