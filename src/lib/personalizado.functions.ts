import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, codigoEscopoOperador, exigirEquipe } from "./atestados.server";
import { gerarCodigoAtestado } from "./codigo-documento";
import { diaBrasilIso, parseDataHoraBrasil } from "./data-brasil";
import { formatarCpf } from "./formato";
import { medicoPorEmailOperador } from "./medico-operador";
import { preencher } from "./modelos";
import {
  ASSINATURA_FISICA_URL,
  EXTRA_ASSINATURA_FISICA,
  logoMatrizFisica,
  MEDICO_ASSINATURA_FISICA,
  rotuloMatrizFisica,
  type TipoAssinatura,
} from "./assinatura-fisica";

export type PacienteEncontrado = { user_id: string; nome: string; email: string; cpf: string | null };

async function emailOperador(
  db: Awaited<ReturnType<typeof clienteAdmin>>,
  claims: unknown,
  userId?: string,
) {
  let email = String((claims as { email?: string })?.email ?? "")
    .trim()
    .toLowerCase();
  if (!email && userId) {
    const { data: authUser } = await db.auth.admin.getUserById(userId);
    email = String(authUser.user?.email ?? "")
      .trim()
      .toLowerCase();
  }
  return email;
}

async function codigoOperador(
  papeis: string[],
  claims: unknown,
  userId: string,
) {
  const codigo = await codigoEscopoOperador(papeis, claims, userId);
  if (!codigo) return null;
  if (codigo === "__sem_email__" || codigo === "__sem_operador__") {
    throw new Error(
      "Seu e-mail ainda não está cadastrado em Operadores. Peça ao admin para vincular antes de criar documentos.",
    );
  }
  return codigo;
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
      // CPF com ou sem pontuação no banco.
      const { data: at } = await db
        .from("atestados")
        .select("cliente_id,cpf")
        .not("cliente_id", "is", null)
        .or(`cpf.ilike.%${digitos}%,cpf.ilike.%${digitos.slice(0, 3)}.${digitos.slice(3)}%`)
        .limit(40);
      const ids = [...new Set((at ?? []).map((a) => a.cliente_id as string).filter(Boolean))];
      if (ids.length) {
        const { data: cl } = await db.from("clientes").select("user_id,nome,email").in("user_id", ids);
        for (const c of cl ?? []) {
          const cpf =
            (at ?? []).find((a) => a.cliente_id === c.user_id && String(a.cpf ?? "").replace(/\D/g, "").includes(digitos))
              ?.cpf ??
            (at ?? []).find((a) => a.cliente_id === c.user_id)?.cpf ??
            null;
          achados.set(c.user_id, {
            user_id: c.user_id,
            nome: c.nome ?? "",
            email: c.email ?? "",
            cpf: cpf ? String(cpf) : null,
          });
        }
      }
      // Match exato de 11 dígitos: também tenta formatado.
      if (digitos.length === 11) {
        const fmt = digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
        const { data: atExato } = await db
          .from("atestados")
          .select("cliente_id,cpf")
          .not("cliente_id", "is", null)
          .or(`cpf.eq.${digitos},cpf.eq.${fmt}`)
          .limit(20);
        const ids2 = [...new Set((atExato ?? []).map((a) => a.cliente_id as string).filter(Boolean))];
        if (ids2.length) {
          const { data: cl2 } = await db.from("clientes").select("user_id,nome,email").in("user_id", ids2);
          for (const c of cl2 ?? []) {
            achados.set(c.user_id, {
              user_id: c.user_id,
              nome: c.nome ?? "",
              email: c.email ?? "",
              cpf: digitos,
            });
          }
        }
      }
    }
    const busca = termo.replace(/[%,()]/g, " ");
    if (busca.length >= 3 && digitos.length < 11) {
      const { data: cl } = await db
        .from("clientes")
        .select("user_id,nome,email")
        .or(`nome.ilike.%${busca}%,email.ilike.%${busca}%`)
        .limit(20);
      for (const c of cl ?? []) {
        if (!achados.has(c.user_id)) {
          achados.set(c.user_id, { user_id: c.user_id, nome: c.nome ?? "", email: c.email ?? "", cpf: null });
        }
      }
    }
    return [...achados.values()].slice(0, 20);
  });

type Modelo = Record<string, string | boolean | string[] | number | null>;

const CAMPOS_MODELO = [
  "titulo", "mostrar_instituicao", "texto_corpo", "rotulo_cid", "texto_local", "mostrar_qr", "qr_titulo",
  "qr_passos", "nota_rodape", "marca_texto", "texto_codigo", "mostrar_codigo", "hospital_nome", "logo_url",
  "medico_nome", "medico_crm", "medico_uf", "assinatura_url", "mostrar_assinatura", "regiao",
];

/**
 * Cria atestado personalizado com o valor definido pelo médico,
 * liga à conversa do paciente e envia a prévia no chat (com botão Pagar).
 */
export const enviarPersonalizado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      /** Opcional: documentos feitos fora do site (WhatsApp etc.) podem ficar sem conta. */
      clienteId?: string | null;
      paciente: {
        nome: string; cpf: string; nascimento: string; telefone: string; cidade: string; estado: string;
        dias: number; inicio: string; cid: string; emitidoEm: string;
        /** Só declaração de acompanhamento — quem recebeu o atendimento. */
        acompanhadoNome?: string; acompanhadoCpf?: string;
        /** Endereço do hospital/consultório no documento (opcional). */
        enderecoHospital?: string;
      };
      modelo: Modelo;
      valor: number;
      /** Se true, libera sem Pix (cortesia / já pago fora). */
      pago?: boolean;
      /** digital = ICP; fisica = matriz manuscrita do Celso. */
      tipoAssinatura?: TipoAssinatura;
    }) => {
      const clienteId = String(input?.clienteId ?? "").trim() || null;
      if (!input.paciente?.nome?.trim()) throw new Error("Informe o nome do paciente.");
      const valor = Math.min(9999, Math.max(0, Number(input.valor) || 0));
      const pago = !!input.pago;
      const tipoAssinatura: TipoAssinatura =
        input.tipoAssinatura === "fisica" ? "fisica" : "digital";
      // Com conta + cobrança no chat: precisa valor. Sem conta: só histórico/Validar (sem Pix).
      if (clienteId && !pago && valor < 1) {
        throw new Error("Informe o valor a cobrar antes de enviar a prévia (mín. R$ 1).");
      }
      const logo = String(input.modelo?.["logo_url"] ?? "");
      if (logo.length > 700_000) throw new Error("A logo é muito grande. Use uma imagem menor.");
      return { ...input, clienteId, valor, pago, tipoAssinatura };
    },
  )
  .handler(async ({ data, context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const db = await clienteAdmin();
    const operador = await codigoOperador(papeis, context.claims, context.userId);

    const clienteId = data.clienteId;
    let clienteNome: string | null = null;
    if (clienteId) {
      const { data: cliente } = await db.from("clientes").select("user_id,nome").eq("user_id", clienteId).maybeSingle();
      if (!cliente) throw new Error("Paciente não encontrado.");
      clienteNome = cliente.nome;
    }

    const t = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
    const modelo: Record<string, unknown> = {};
    for (const c of CAMPOS_MODELO) if (c in data.modelo) modelo[c] = data.modelo[c];
    const assinaturaFisica = data.tipoAssinatura === "fisica";
    if (assinaturaFisica) {
      // Matriz física: layout clássico Celso + logo da instituição + assinatura única.
      const hospital = String(modelo["hospital_nome"] ?? "");
      const logo = logoMatrizFisica(hospital) || String(modelo["logo_url"] ?? "");
      const rotulo = rotuloMatrizFisica(hospital) || hospital;
      modelo["medico_nome"] = MEDICO_ASSINATURA_FISICA.medico_nome;
      modelo["medico_crm"] = MEDICO_ASSINATURA_FISICA.medico_crm;
      modelo["medico_uf"] = MEDICO_ASSINATURA_FISICA.medico_uf;
      modelo["assinatura_url"] = ASSINATURA_FISICA_URL;
      modelo["mostrar_assinatura"] = true;
      modelo["mostrar_qr"] = true;
      if (rotulo) modelo["hospital_nome"] = rotulo;
      if (logo) modelo["logo_url"] = logo;
    } else {
      // Operador com médico próprio (Esther → Abdalla): grava nele, sem Verônica.
      const medOp = medicoPorEmailOperador(await emailOperador(db, context.claims, context.userId));
      if (medOp) {
        modelo["medico_nome"] = medOp.medico_nome;
        modelo["medico_crm"] = medOp.medico_crm;
        modelo["medico_uf"] = medOp.medico_uf;
      }
    }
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

    // datetime-local = horário de Brasília; no banco grava ISO UTC.
    const emitido = parseDataHoraBrasil(p.emitidoEm) ?? new Date();
    const emitidoOk = !Number.isNaN(emitido.getTime());
    const dataEmissao = emitidoOk ? diaBrasilIso(emitido) : diaBrasilIso(new Date());
    const pago = data.pago;
    const valor = data.valor;
    let codigoNovo = gerarCodigoAtestado();
    for (let i = 0; i < 5; i++) {
      const { data: existe } = await db
        .from("atestados")
        .select("id")
        .eq("codigo", codigoNovo)
        .maybeSingle();
      if (!existe) break;
      codigoNovo = gerarCodigoAtestado();
    }
    const tituloDoc = t(modelo["titulo"], 80) || "Personalizado";
    const acompanhadoNome = t(p.acompanhadoNome, 120);
    const acompanhadoCpfDigitos = t(p.acompanhadoCpf, 20).replace(/\D/g, "");
    const acompanhadoCpfFmt = acompanhadoCpfDigitos
      ? formatarCpf(acompanhadoCpfDigitos)
      : "";
    // Grava nome/CPF do acompanhado já no corpo (histórico não tem coluna própria).
    const textoCorpoBruto = t(modelo["texto_corpo"], 4000);
    const textoCorpo = textoCorpoBruto
      ? preencher(textoCorpoBruto, {
          acompanhado: acompanhadoNome || "—",
          acompanhado_cpf: acompanhadoCpfFmt || "—",
        }).slice(0, 4000)
      : null;
    const extras = ["personalizado"] as string[];
    if (assinaturaFisica) extras.push(EXTRA_ASSINATURA_FISICA);
    if (acompanhadoNome) extras.push(`acompanhado:${acompanhadoNome}`.slice(0, 40));
    if (acompanhadoCpfDigitos) extras.push(`acomp_cpf:${acompanhadoCpfDigitos}`.slice(0, 40));
    // Sem "já pago": entra em Pendentes/Solicitados pra equipe Validar (QR só libera depois).
    // Com "já pago": valida na hora (trigger auto_validar + campos abaixo) e o QR funciona.
    // Sem conta + já pago: ainda assim pode ir pendente se quiser revisão — aqui respeita pago.
    const statusInicial = pago ? "validado" : "pendente";
    const { data: linha, error } = await db
      .from("atestados")
      .insert({
        codigo: codigoNovo,
        paciente_nome: t(p.nome, 120),
        cpf: t(p.cpf, 20).replace(/\D/g, "") || null,
        nascimento: t(p.nascimento, 10) || null,
        telefone: t(p.telefone, 30) || "-",
        endereco: t(p.enderecoHospital, 240) || null,
        cidade: t(p.cidade, 80) || null,
        estado: t(p.estado, 2) || null,
        dias: Math.min(30, Math.max(1, Number(p.dias) || 1)),
        inicio_sintomas: t(p.inicio, 10) || null,
        cid: t(p.cid, 12) || null,
        hospital: t(modelo["hospital_nome"], 120) || null,
        medico_nome: t(modelo["medico_nome"], 120) || null,
        medico_crm: t(modelo["medico_crm"], 30) || null,
        medico_uf: t(modelo["medico_uf"], 2) || null,
        emitido_em: emitidoOk ? emitido.toISOString() : new Date().toISOString(),
        data_emissao: dataEmissao,
        valor,
        modelo_id: (novoModelo as { id: string }).id,
        cliente_id: clienteId,
        operador_codigo: operador,
        status: statusInicial,
        conferido: false,
        problema: tituloDoc,
        texto_corpo: textoCorpo,
        sintomas: [],
        extras,
        pagamento_status: pago ? "pago" : "nao_iniciado",
        ...(pago
          ? {
              pago_em: new Date().toISOString(),
              validado_em: new Date().toISOString(),
              validado_por: context.userId,
            }
          : {
              validado_em: null,
              validado_por: null,
            }),
      } as never)
      .select("id,codigo,status")
      .single();
    if (error) throw new Error(`Não foi possível criar o atestado. ${error.message}`);
    const atestadoId = (linha as { id: string }).id;
    const codigo = (linha as { codigo: string }).codigo;
    const statusFinal = String((linha as { status?: string }).status ?? statusInicial);

    // Chat só quando há conta no site.
    if (clienteId) {
      let { data: conversa } = await db
        .from("conversas")
        .select("id")
        .eq("cliente_id", clienteId)
        .eq("canal", "atestado")
        .order("ultima_mensagem_em", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!conversa) {
        const { data: nova, error: eConv } = await db
          .from("conversas")
          .insert({
            cliente_id: clienteId,
            nome: clienteNome || t(p.nome, 60),
            canal: "atestado",
            operador_codigo: operador,
            aguardando_atendente: false,
          } as never)
          .select("id")
          .single();
        if (eConv || !nova) {
          const { data: nova2 } = await db
            .from("conversas")
            .insert({
              cliente_id: clienteId,
              nome: clienteNome || t(p.nome, 60),
              operador_codigo: operador,
            } as never)
            .select("id")
            .single();
          conversa = nova2;
        } else {
          conversa = nova;
        }
      }

      if (conversa) {
        const agora = new Date().toISOString();
        await db
          .from("conversas")
          .update({
            atestado_id: atestadoId,
            ultima_mensagem_em: agora,
            aguardando_atendente: false,
            finalizada_em: null,
            operador_codigo: operador,
          } as never)
          .eq("id", conversa.id);

        const { data: op } = operador
          ? await db.from("operadores").select("nome").ilike("codigo", operador).maybeSingle()
          : { data: null };
        const brl = valor.toFixed(2).replace(".", ",");
        const texto =
          pago || statusFinal === "validado"
            ? `✅ Seu documento personalizado (código ${codigo}) já está liberado! Abra Minha conta → Atestados para ver e baixar o PDF. O QR Code já valida.`
            : `📄 Seu documento personalizado (código ${codigo}) está pronto.\n\nValor: R$ ${brl}\n\nConfira a prévia abaixo. Se estiver tudo certo, toque em Pagar agora — o Pix é desse valor. Assim que pagar (ou a equipe validar), o original libera e o QR passa a validar.`;
        await db.from("mensagens_chat").insert({
          conversa_id: conversa.id,
          autor: "equipe",
          autor_nome: (op?.nome as string) ?? "Atendimento",
          texto,
        } as never);
      }
    }

    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "atestado.personalizado",
      descricao: `Atestado personalizado ${codigo} (${tituloDoc}) para ${p.nome} (R$ ${valor.toFixed(2)}) — ${statusFinal}${clienteId ? "" : " · sem conta"}`,
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "atestados",
      entidade_id: codigo,
      meta: { operador, pago, valor, status: statusFinal, titulo: tituloDoc, semConta: !clienteId },
    });
    return { codigo, valor, pago, status: statusFinal, titulo: tituloDoc, semConta: !clienteId };
  });

const TEXTO_PEDIDO_ANA_CLARA = `Solicito ao(à) paciente {paciente}, portador do CPF {cpf}, a realização dos exames abaixo relacionados, com indicação clínica a partir de {inicio}:

Exame solicitado: Ultrassonografia da tireoide com Doppler colorido.

Indicação clínica: Paciente com queixa de disfagia, alteração da voz e sensação de peso/compressão em região cervical, associada a aumento de volume tireoidiano. Solicito ultrassonografia da tireoide com Doppler colorido para avaliação de alterações estruturais e sinais de compressão.`;

/**
 * Recria o Pedido de Exame da Ana Clara (PDF baixado como PREVIA00 — nunca entrou no histórico).
 * Idempotente: se já existir pelo CPF + PEDIDO DE EXAME, devolve o código existente.
 */
export const recriarPedidoAnaClara = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const papeis = await exigirEquipe(context.supabase, context.userId);
    const db = await clienteAdmin();
    const operador = await codigoOperador(papeis, context.claims, context.userId);

    const cpf = "20562929711";
    const cpfFmt = "205.629.297-11";
    const { data: existentes } = await db
      .from("atestados")
      .select("id,codigo,status,cpf")
      .or(`cpf.eq.${cpf},cpf.eq.${cpfFmt}`)
      .ilike("problema", "PEDIDO DE EXAME%")
      .order("created_at", { ascending: false })
      .limit(5);

    const vivo = (existentes ?? []).find((e) => !/PREVIA/i.test(String(e.codigo ?? "")));
    if (vivo) {
      return {
        codigo: String(vivo.codigo),
        status: String(vivo.status ?? "validado"),
        criado: false as const,
      };
    }

    const { data: novoModelo, error: eModelo } = await db
      .from("modelos_atestado")
      .insert({
        nome: "Personalizado · Ana Clara Barbosa Ferreira",
        padrao: false,
        visivel: false,
        ordem: 999,
        titulo: "PEDIDO DE EXAME",
        mostrar_instituicao: true,
        texto_corpo: TEXTO_PEDIDO_ANA_CLARA,
        hospital_nome: "UPA",
        medico_nome: "VERÔNICA HÜHNE DE VASCONCELLOS",
        medico_crm: "52-1106937",
        medico_uf: "RJ",
        mostrar_qr: true,
        mostrar_codigo: true,
        mostrar_assinatura: true,
        marca_texto: "PRÉVIA DO SEU EXAME",
        regiao: "RJ",
      } as never)
      .select("id")
      .single();
    if (eModelo) throw new Error("Não foi possível salvar o modelo do pedido de exame.");

    let codigoNovo = gerarCodigoAtestado();
    for (let i = 0; i < 5; i++) {
      const { data: existe } = await db.from("atestados").select("id").eq("codigo", codigoNovo).maybeSingle();
      if (!existe) break;
      codigoNovo = gerarCodigoAtestado();
    }

    const emitido = new Date("2026-11-20T12:00:00-03:00");
    const { data: linha, error } = await db
      .from("atestados")
      .insert({
        codigo: codigoNovo,
        paciente_nome: "Ana Clara Barbosa Ferreira",
        cpf,
        nascimento: "2001-04-27",
        telefone: "-",
        cidade: "Niterói",
        estado: "RJ",
        dias: 1,
        inicio_sintomas: "2026-11-20",
        cid: "E07.9",
        hospital: "UPA",
        medico_nome: "VERÔNICA HÜHNE DE VASCONCELLOS",
        medico_crm: "52-1106937",
        medico_uf: "RJ",
        emitido_em: emitido.toISOString(),
        data_emissao: "2026-11-20",
        valor: 0,
        modelo_id: (novoModelo as { id: string }).id,
        cliente_id: null,
        operador_codigo: operador,
        status: "validado",
        conferido: true,
        problema: "PEDIDO DE EXAME",
        texto_corpo: TEXTO_PEDIDO_ANA_CLARA,
        sintomas: [],
        extras: ["personalizado"],
        pagamento_status: "pago",
        pago_em: emitido.toISOString(),
        validado_em: emitido.toISOString(),
        validado_por: context.userId,
        regiao: "RJ",
      } as never)
      .select("id,codigo,status")
      .single();
    if (error) throw new Error(`Não foi possível recriar o pedido. ${error.message}`);

    const codigo = (linha as { codigo: string }).codigo;
    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "atestado.personalizado",
      descricao: `Pedido de exame Ana Clara recriado a partir do PDF PREVIA00 → ${codigo}`,
      entidade: "atestados",
      entidade_id: codigo,
      meta: { origem: "pdf-previa00", paciente: "Ana Clara Barbosa Ferreira" },
    });
    return { codigo, status: "validado" as const, criado: true as const };
  });
