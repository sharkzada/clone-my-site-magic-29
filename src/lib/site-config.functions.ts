import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clienteAdmin, exigirAdmin, exigirEquipe, exigirSessao2fa } from "./atestados.server";

const texto = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export const carregarConfigAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirEquipe(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const { data: config } = await supabase.from("site_config").select("*").maybeSingle();
    const { data: avaliacoes } = await supabase
      .from("avaliacoes")
      .select("*")
      .order("ordem", { ascending: true });
    const { data: adicionais } = await supabase
      .from("adicionais")
      .select("*")
      .order("ordem", { ascending: true });
    return {
      config: config ?? null,
      avaliacoes: avaliacoes ?? [],
      adicionais: adicionais ?? [],
    };
  });

export const salvarConfigSite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, unknown>) => {
    const tem = (k: string) => Object.prototype.hasOwnProperty.call(input, k);
    const patch: Record<string, unknown> = {};
    const set = (k: string, v: unknown) => {
      if (tem(k)) patch[k] = v;
    };
    set("telefone", texto(input["telefone"], 40));
    set("email", texto(input["email"], 120));
    set("endereco", texto(input["endereco"], 300));
    set("whatsapp_numero", texto(input["whatsapp_numero"], 20).replace(/\D/g, ""));
    set("whatsapp_pedidos", texto(input["whatsapp_pedidos"], 20).replace(/\D/g, ""));
    set("whatsapp_mensagem", texto(input["whatsapp_mensagem"], 400));
    set("avaliacoes_nota", Math.min(5, Math.max(0, Number(input["avaliacoes_nota"]) || 0)));
    set("avaliacoes_total", Math.max(0, Math.round(Number(input["avaliacoes_total"]) || 0)));
    set("comunicado_ativo", input["comunicado_ativo"] !== false);
    set("comunicado_titulo", texto(input["comunicado_titulo"], 60) || "COMUNICADO");
    set("comunicado_texto", texto(input["comunicado_texto"], 400));
    set("comunicado_dominio", texto(input["comunicado_dominio"], 120));
    set("comunicado_botao", texto(input["comunicado_botao"], 60) || "Entendi, continuar");
    set("rastreamento_ativo", input["rastreamento_ativo"] === true);
    set("gtm_id", texto(input["gtm_id"], 30));
    set("ga_id", texto(input["ga_id"], 30));
    set("google_ads_id", texto(input["google_ads_id"], 30));
    set("google_ads_label", texto(input["google_ads_label"], 60));
    set("utmify_pixel_id", texto(input["utmify_pixel_id"], 60));
    set("utmify_ativo", input["utmify_ativo"] === true);
    set("clarity_id", texto(input["clarity_id"], 40));
    set("cid_para_todos", input["cid_para_todos"] === true);
    set("pagamento_pix_ativo", input["pagamento_pix_ativo"] === true);
    return patch;
  })
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    // Campos de marketing/tracking = aba Integrações → exige 2FA da sessão.
    const chavesIntegracao = [
      "rastreamento_ativo",
      "gtm_id",
      "ga_id",
      "google_ads_id",
      "google_ads_label",
      "utmify_pixel_id",
      "utmify_ativo",
      "clarity_id",
    ];
    if (chavesIntegracao.some((k) => Object.prototype.hasOwnProperty.call(data, k))) {
      await exigirSessao2fa(context.userId);
    }
    const supabase = await clienteAdmin();
    const { error } = await supabase
      .from("site_config")
      .upsert({ id: true, ...data } as never, { onConflict: "id" });
    if (error) throw new Error("Não foi possível salvar as configurações.");

    const { registrarLog } = await import("./logs.server");
    await registrarLog({
      evento: "config.salva",
      descricao: "Configurações do site atualizadas",
      ator_id: context.userId,
      ator_email: (context.claims as { email?: string } | null)?.email ?? null,
      entidade: "site_config",
    });
    return { ok: true };
  });


export const salvarAvaliacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, unknown>) => ({
    id: input["id"] ? String(input["id"]) : null,
    nome: texto(input["nome"], 80),
    tempo: texto(input["tempo"], 40),
    texto: texto(input["texto"], 600),
    nota: Math.min(5, Math.max(1, Math.round(Number(input["nota"]) || 5))),
    ordem: Math.max(0, Math.round(Number(input["ordem"]) || 0)),
    visivel: input["visivel"] !== false,
  }))
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    if (!data.nome || !data.texto) throw new Error("Informe o nome e o texto da avaliação.");
    const supabase = await clienteAdmin();
    const campos = {
      nome: data.nome,
      tempo: data.tempo,
      texto: data.texto,
      nota: data.nota,
      ordem: data.ordem,
      visivel: data.visivel,
    };
    const { error } = data.id
      ? await supabase.from("avaliacoes").update(campos as never).eq("id", data.id)
      : await supabase.from("avaliacoes").insert(campos as never);
    if (error) throw new Error("Não foi possível salvar a avaliação.");
    return { ok: true };
  });

export const excluirAvaliacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => ({ id: String(input.id) }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const { error } = await supabase.from("avaliacoes").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível excluir a avaliação.");
    return { ok: true };
  });

export const salvarAdicional = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, unknown>) => ({
    id: input["id"] ? String(input["id"]) : null,
    chave: texto(input["chave"], 30).toLowerCase().replace(/[^a-z0-9_-]/g, ""),
    titulo: texto(input["titulo"], 120),
    descricao: texto(input["descricao"], 400),
    preco: Math.max(0, Number(input["preco"]) || 0),
    tag: texto(input["tag"], 40),
    icone: texto(input["icone"], 20) || "plus",
    ordem: Math.max(0, Math.round(Number(input["ordem"]) || 0)),
    visivel: input["visivel"] !== false,
  }))
  .handler(async ({ data, context }) => {
    await exigirEquipe(context.supabase, context.userId);
    if (!data.chave || !data.titulo) throw new Error("Informe a chave e o título do adicional.");
    const supabase = await clienteAdmin();
    const campos = {
      chave: data.chave,
      titulo: data.titulo,
      descricao: data.descricao,
      preco: data.preco,
      tag: data.tag,
      icone: data.icone,
      ordem: data.ordem,
      visivel: data.visivel,
    };
    const { error } = data.id
      ? await supabase.from("adicionais").update(campos as never).eq("id", data.id)
      : await supabase.from("adicionais").insert(campos as never);
    if (error) throw new Error("Não foi possível salvar o adicional.");
    return { ok: true };
  });

export const excluirAdicional = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => ({ id: String(input.id) }))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context.supabase, context.userId);
    const supabase = await clienteAdmin();
    const { error } = await supabase.from("adicionais").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível excluir o adicional.");
    return { ok: true };
  });
