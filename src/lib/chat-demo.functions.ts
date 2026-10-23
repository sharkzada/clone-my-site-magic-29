import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirAdmin } from "./atestados.server";

/**
 * Limpa TODO o histórico de chat (conversas + mensagens + cobranças do chat).
 * Mantém clientes, usuários, atestados, saques, cupons etc.
 * Em seguida cria 3 conversas-exemplo autoexplicativas pro treino do painel.
 */
export const limparChatsECarregarExemplos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const db = await clienteAdmin();

    // Apaga conversas → CASCADE em mensagens_chat e cobrancas_chat.
    const { error: delErr } = await db.from("conversas").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (delErr) {
      // Fallback: tenta delete sem filtro (alguns drivers exigem).
      const { error: del2 } = await db.from("conversas").delete().gte("created_at", "1970-01-01");
      if (del2) throw new Error(del2.message || delErr.message);
    }

    const agora = Date.now();
    const iso = (minutosAtras: number) => new Date(agora - minutosAtras * 60_000).toISOString();

    type Exemplo = {
      token: string;
      nome: string;
      canal: "atestado" | "suporte" | "encaminhamento";
      aguardando: boolean;
      operador: string | null;
      msgs: Array<{ autor: "paciente" | "equipe"; nome: string; texto: string; min: number; lida?: boolean }>;
    };

    const exemplos: Exemplo[] = [
      {
        token: "demo-exemplo-fila",
        nome: "[EXEMPLO] Paciente na fila",
        canal: "atestado",
        aguardando: true,
        operador: null,
        msgs: [
          {
            autor: "paciente",
            nome: "Maria Exemplo",
            texto: "Olá! Quero solicitar um atestado de 2 dias.",
            min: 8,
            lida: false,
          },
          {
            autor: "paciente",
            nome: "Maria Exemplo",
            texto: "Quero falar com um atendente.",
            min: 7,
            lida: false,
          },
          {
            autor: "equipe",
            nome: "Sistema",
            texto:
              "📌 EXEMPLO DE TREINO: este chat aparece na fila com o selo “Aguardando”. Clique em Assumir pra atender. Depois responda na caixa de mensagem.",
            min: 6,
            lida: true,
          },
        ],
      },
      {
        token: "demo-exemplo-atendimento",
        nome: "[EXEMPLO] Em atendimento — Pix",
        canal: "atestado",
        aguardando: false,
        // Sem operador fixo: qualquer da equipe vê e pode praticar a resposta.
        operador: null,
        msgs: [
          {
            autor: "paciente",
            nome: "João Exemplo",
            texto: "Preciso do atestado pra entregar no trabalho amanhã.",
            min: 20,
            lida: true,
          },
          {
            autor: "equipe",
            nome: "Atendente",
            texto:
              "Olá João! Já confiro seus dados. Em seguida mando a prévia do documento e o botão de pagar via Pix.",
            min: 18,
            lida: true,
          },
          {
            autor: "equipe",
            nome: "Sistema",
            texto:
              "📌 EXEMPLO: depois que o paciente paga, o status vira “pago” e o PDF original fica disponível. Use Pendentes/Atestados pra emitir e validar.",
            min: 15,
            lida: true,
          },
          {
            autor: "paciente",
            nome: "João Exemplo",
            texto: "Ok, aguardo a prévia!",
            min: 12,
            lida: false,
          },
        ],
      },
      {
        token: "demo-exemplo-suporte",
        nome: "[EXEMPLO] Suporte médico",
        canal: "suporte",
        aguardando: true,
        operador: null,
        msgs: [
          {
            autor: "paciente",
            nome: "Ana Exemplo",
            texto: "Oi, preciso de ajuda com um encaminhamento / dúvida médica.",
            min: 5,
            lida: false,
          },
          {
            autor: "equipe",
            nome: "Sistema",
            texto:
              "📌 EXEMPLO: conversas do canal “Suporte” ficam separadas de “Atestado”. Assuma, oriente o paciente e, se for o caso, encaminhe para emissão de documento.",
            min: 4,
            lida: true,
          },
        ],
      },
    ];

    let criadas = 0;
    for (const ex of exemplos) {
      const { data: conv, error: cErr } = await db
        .from("conversas")
        .insert({
          token_acesso: ex.token,
          cliente_id: null,
          nome: ex.nome,
          canal: ex.canal,
          operador_codigo: ex.operador,
          aguardando_atendente: ex.aguardando,
          atendente_pedido_em: ex.aguardando ? iso(7) : null,
          assumida_em: ex.operador ? iso(18) : null,
          finalizada_em: null,
          personalizado: false,
          ultima_mensagem_em: iso(Math.min(...ex.msgs.map((m) => m.min))),
        } as never)
        .select("id")
        .maybeSingle();
      if (cErr || !conv) throw new Error(cErr?.message || "Falha ao criar conversa exemplo.");
      const id = (conv as { id: string }).id;
      const linhas = ex.msgs.map((m) => ({
        conversa_id: id,
        autor: m.autor,
        autor_nome: m.nome,
        texto: m.texto,
        lida: m.lida !== false,
        created_at: iso(m.min),
      }));
      const { error: mErr } = await db.from("mensagens_chat").insert(linhas as never);
      if (mErr) throw new Error(mErr.message);
      criadas += 1;
    }

    return { ok: true as const, exemplos: criadas };
  });
