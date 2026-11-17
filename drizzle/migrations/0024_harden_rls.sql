-- Endurece RLS: remove políticas permissivas (USING/WITH CHECK true),
-- fecha tabelas com PII/segredos para anon e cria acesso mínimo (dono + equipe).
-- service_role continua bypassando RLS (server functions / webhooks).
-- Rode no Supabase: SQL Editor → New query → Run. Depois re-scan no Lovable Security.

-- 1) Remove qualquer política "libera geral"
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        qual IN ('true', '(true)')
        OR with_check IN ('true', '(true)')
      )
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      r.policyname,
      r.schemaname,
      r.tablename
    );
  END LOOP;
END $$;

-- 2) Garante RLS ligado nas tabelas sensíveis / de catálogo
ALTER TABLE IF EXISTS public.atestados ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.operadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.saques ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.conversas ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.mensagens_chat ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cobrancas_chat ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.documentos_historico ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.encaminhamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.indicacoes_ganhos ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.acessos_pendentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.acessos_previos ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.modelos_atestado ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.logos_hospitais ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.site_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.avaliacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.adicionais ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.precos_dias ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cupons_resgates ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.avisos_crm ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.avisos_crm_lidos ENABLE ROW LEVEL SECURITY;

-- 3) Anon não lê PII / segredos / chat / saques
REVOKE ALL ON TABLE public.atestados FROM anon;
REVOKE ALL ON TABLE public.operadores FROM anon;
REVOKE ALL ON TABLE public.saques FROM anon;
REVOKE ALL ON TABLE public.conversas FROM anon;
REVOKE ALL ON TABLE public.mensagens_chat FROM anon;
REVOKE ALL ON TABLE public.cobrancas_chat FROM anon;
REVOKE ALL ON TABLE public.documentos_historico FROM anon;
REVOKE ALL ON TABLE public.encaminhamentos FROM anon;
REVOKE ALL ON TABLE public.clientes FROM anon;
REVOKE ALL ON TABLE public.indicacoes_ganhos FROM anon;
REVOKE ALL ON TABLE public.user_roles FROM anon;
REVOKE ALL ON TABLE public.acessos_pendentes FROM anon;
REVOKE ALL ON TABLE public.acessos_previos FROM anon;
REVOKE ALL ON TABLE public.modelos_atestado FROM anon;
REVOKE ALL ON TABLE public.logos_hospitais FROM anon;
REVOKE ALL ON TABLE public.cupons FROM anon;
REVOKE ALL ON TABLE public.cupons_resgates FROM anon;
REVOKE ALL ON TABLE public.avisos_crm_lidos FROM anon;

-- Catálogo público do site (sem PII de paciente)
GRANT SELECT ON TABLE public.site_config TO anon, authenticated;
GRANT SELECT ON TABLE public.avaliacoes TO anon, authenticated;
GRANT SELECT ON TABLE public.adicionais TO anon, authenticated;
GRANT SELECT ON TABLE public.precos_dias TO anon, authenticated;
GRANT SELECT ON TABLE public.avisos_crm TO authenticated;

GRANT SELECT ON TABLE public.atestados TO authenticated;
GRANT SELECT ON TABLE public.operadores TO authenticated;
GRANT SELECT ON TABLE public.saques TO authenticated;
GRANT SELECT ON TABLE public.conversas TO authenticated;
GRANT SELECT ON TABLE public.mensagens_chat TO authenticated;
GRANT SELECT ON TABLE public.documentos_historico TO authenticated;
GRANT SELECT ON TABLE public.encaminhamentos TO authenticated;
GRANT SELECT ON TABLE public.clientes TO authenticated;
GRANT SELECT ON TABLE public.indicacoes_ganhos TO authenticated;
GRANT SELECT ON TABLE public.modelos_atestado TO authenticated;
GRANT SELECT ON TABLE public.logos_hospitais TO authenticated;
GRANT SELECT ON TABLE public.cupons_resgates TO authenticated;
GRANT SELECT ON TABLE public.avisos_crm_lidos TO authenticated;

GRANT ALL ON TABLE public.atestados TO service_role;
GRANT ALL ON TABLE public.operadores TO service_role;
GRANT ALL ON TABLE public.saques TO service_role;
GRANT ALL ON TABLE public.conversas TO service_role;
GRANT ALL ON TABLE public.mensagens_chat TO service_role;
GRANT ALL ON TABLE public.cobrancas_chat TO service_role;
GRANT ALL ON TABLE public.documentos_historico TO service_role;
GRANT ALL ON TABLE public.encaminhamentos TO service_role;
GRANT ALL ON TABLE public.clientes TO service_role;
GRANT ALL ON TABLE public.indicacoes_ganhos TO service_role;
GRANT ALL ON TABLE public.modelos_atestado TO service_role;
GRANT ALL ON TABLE public.logos_hospitais TO service_role;
GRANT ALL ON TABLE public.precos_dias TO service_role;
GRANT ALL ON TABLE public.site_config TO service_role;
GRANT ALL ON TABLE public.avaliacoes TO service_role;
GRANT ALL ON TABLE public.adicionais TO service_role;
GRANT ALL ON TABLE public.cupons TO service_role;
GRANT ALL ON TABLE public.cupons_resgates TO service_role;
GRANT ALL ON TABLE public.avisos_crm TO service_role;
GRANT ALL ON TABLE public.avisos_crm_lidos TO service_role;
GRANT ALL ON TABLE public.user_roles TO service_role;

-- 4) Políticas: atestados (CPF/telefone/email)
DROP POLICY IF EXISTS "cliente le proprios atestados" ON public.atestados;
CREATE POLICY "cliente le proprios atestados"
  ON public.atestados FOR SELECT TO authenticated
  USING (cliente_id = auth.uid());

DROP POLICY IF EXISTS "equipe le atestados" ON public.atestados;
CREATE POLICY "equipe le atestados"
  ON public.atestados FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "equipe escreve atestados" ON public.atestados;
CREATE POLICY "equipe escreve atestados"
  ON public.atestados FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- 5) operadores (gateway keys) — só equipe; writes via service_role
DROP POLICY IF EXISTS "equipe le operadores" ON public.operadores;
CREATE POLICY "equipe le operadores"
  ON public.operadores FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

-- 6) saques (PIX + documento)
DROP POLICY IF EXISTS "cliente le proprios saques" ON public.saques;
CREATE POLICY "cliente le proprios saques"
  ON public.saques FOR SELECT TO authenticated
  USING (cliente_id = auth.uid());

DROP POLICY IF EXISTS "equipe le saques" ON public.saques;
CREATE POLICY "equipe le saques"
  ON public.saques FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

-- 7) conversas / mensagens
DROP POLICY IF EXISTS "cliente le proprias conversas" ON public.conversas;
CREATE POLICY "cliente le proprias conversas"
  ON public.conversas FOR SELECT TO authenticated
  USING (cliente_id = auth.uid());

DROP POLICY IF EXISTS "equipe le conversas" ON public.conversas;
CREATE POLICY "equipe le conversas"
  ON public.conversas FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "cliente le mensagens das conversas" ON public.mensagens_chat;
CREATE POLICY "cliente le mensagens das conversas"
  ON public.mensagens_chat FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversas c
      WHERE c.id = conversa_id AND c.cliente_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "equipe le mensagens" ON public.mensagens_chat;
CREATE POLICY "equipe le mensagens"
  ON public.mensagens_chat FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

-- 8) documentos_historico
DROP POLICY IF EXISTS "cliente le proprio historico docs" ON public.documentos_historico;
CREATE POLICY "cliente le proprio historico docs"
  ON public.documentos_historico FOR SELECT TO authenticated
  USING (cliente_id = auth.uid());

DROP POLICY IF EXISTS "equipe le historico docs" ON public.documentos_historico;
CREATE POLICY "equipe le historico docs"
  ON public.documentos_historico FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

-- 9) encaminhamentos (reforço)
DROP POLICY IF EXISTS "equipe le encaminhamentos" ON public.encaminhamentos;
CREATE POLICY "equipe le encaminhamentos"
  ON public.encaminhamentos FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "cliente le proprios encaminhamentos" ON public.encaminhamentos;
CREATE POLICY "cliente le proprios encaminhamentos"
  ON public.encaminhamentos FOR SELECT TO authenticated
  USING (cliente_id = auth.uid());

-- 10) clientes / ganhos (reforço)
DROP POLICY IF EXISTS "cliente le propria conta" ON public.clientes;
CREATE POLICY "cliente le propria conta"
  ON public.clientes FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "equipe le clientes" ON public.clientes;
CREATE POLICY "equipe le clientes"
  ON public.clientes FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "indicador ve seus ganhos" ON public.indicacoes_ganhos;
CREATE POLICY "indicador ve seus ganhos"
  ON public.indicacoes_ganhos FOR SELECT TO authenticated
  USING (indicador_id = auth.uid());

DROP POLICY IF EXISTS "equipe ve ganhos" ON public.indicacoes_ganhos;
CREATE POLICY "equipe ve ganhos"
  ON public.indicacoes_ganhos FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

-- 11) modelos / logos / preços — painel admin no browser
DROP POLICY IF EXISTS "equipe gerencia modelos" ON public.modelos_atestado;
CREATE POLICY "equipe gerencia modelos"
  ON public.modelos_atestado FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "equipe gerencia logos" ON public.logos_hospitais;
CREATE POLICY "equipe gerencia logos"
  ON public.logos_hospitais FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "publico le precos visiveis" ON public.precos_dias;
CREATE POLICY "publico le precos visiveis"
  ON public.precos_dias FOR SELECT TO anon, authenticated
  USING (visivel = true);

DROP POLICY IF EXISTS "equipe gerencia precos" ON public.precos_dias;
CREATE POLICY "equipe gerencia precos"
  ON public.precos_dias FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- 12) catálogo público do site
DROP POLICY IF EXISTS "publico le site_config" ON public.site_config;
CREATE POLICY "publico le site_config"
  ON public.site_config FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "equipe atualiza site_config" ON public.site_config;
CREATE POLICY "equipe atualiza site_config"
  ON public.site_config FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "publico le avaliacoes" ON public.avaliacoes;
CREATE POLICY "publico le avaliacoes"
  ON public.avaliacoes FOR SELECT TO anon, authenticated
  USING (visivel = true);

DROP POLICY IF EXISTS "equipe gerencia avaliacoes" ON public.avaliacoes;
CREATE POLICY "equipe gerencia avaliacoes"
  ON public.avaliacoes FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "publico le adicionais" ON public.adicionais;
CREATE POLICY "publico le adicionais"
  ON public.adicionais FOR SELECT TO anon, authenticated
  USING (visivel = true);

DROP POLICY IF EXISTS "equipe gerencia adicionais" ON public.adicionais;
CREATE POLICY "equipe gerencia adicionais"
  ON public.adicionais FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- 13) avisos CRM / cupons (leitura autenticada; escrita via service_role ou staff)
DROP POLICY IF EXISTS "autenticado le avisos ativos" ON public.avisos_crm;
CREATE POLICY "autenticado le avisos ativos"
  ON public.avisos_crm FOR SELECT TO authenticated
  USING (ativo = true OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "equipe gerencia avisos" ON public.avisos_crm;
CREATE POLICY "equipe gerencia avisos"
  ON public.avisos_crm FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "usuario le proprios avisos lidos" ON public.avisos_crm_lidos;
CREATE POLICY "usuario le proprios avisos lidos"
  ON public.avisos_crm_lidos FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "usuario marca aviso lido" ON public.avisos_crm_lidos;
CREATE POLICY "usuario marca aviso lido"
  ON public.avisos_crm_lidos FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "equipe le cupons" ON public.cupons;
CREATE POLICY "equipe le cupons"
  ON public.cupons FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "usuario le proprios resgates" ON public.cupons_resgates;
CREATE POLICY "usuario le proprios resgates"
  ON public.cupons_resgates FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

-- 14) user_roles: usuário vê só o próprio papel
DROP POLICY IF EXISTS "usuario le proprio papel" ON public.user_roles;
CREATE POLICY "usuario le proprio papel"
  ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
