export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      acessos_pendentes: {
        Row: {
          created_at: string
          email: string
          id: string
          nome: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          nome?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          nome?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      acessos_previos: {
        Row: {
          created_at: string
          email: string
          papel: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          papel?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          email?: string
          papel?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      adicionais: {
        Row: {
          chave: string
          created_at: string
          descricao: string
          icone: string
          id: string
          ordem: number
          preco: number
          tag: string
          titulo: string
          updated_at: string
          visivel: boolean
        }
        ComputedFields: never
        Insert: {
          chave: string
          created_at?: string
          descricao?: string
          icone?: string
          id?: string
          ordem?: number
          preco?: number
          tag?: string
          titulo: string
          updated_at?: string
          visivel?: boolean
        }
        Update: {
          chave?: string
          created_at?: string
          descricao?: string
          icone?: string
          id?: string
          ordem?: number
          preco?: number
          tag?: string
          titulo?: string
          updated_at?: string
          visivel?: boolean
        }
        Relationships: []
      }
      admin_totp: {
        Row: {
          confirmado: boolean
          created_at: string
          secret: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confirmado?: boolean
          created_at?: string
          secret: string
          user_id: string
        }
        Update: {
          confirmado?: boolean
          created_at?: string
          secret?: string
          user_id?: string
        }
        Relationships: []
      }
      atestados: {
        Row: {
          cep: string | null
          cid: string | null
          cidade: string | null
          cliente_id: string | null
          codigo: string
          comprovante_pagamento: string | null
          conferido: boolean
          conferido_em: string | null
          conferido_por: string | null
          cpf: string | null
          created_at: string
          credito_usado: number
          data_emissao: string | null
          detalhes: string | null
          diagnostico_previo: string | null
          dias: number
          email: string | null
          emitido_em: string | null
          endereco: string | null
          estado: string | null
          extras: string[]
          hospital: string | null
          id: string
          inicio_sintomas: string | null
          medico_crm: string | null
          medico_nome: string | null
          medico_uf: string | null
          modelo_id: string | null
          nascimento: string | null
          observacoes_admin: string | null
          operador_codigo: string | null
          paciente_nome: string
          pagamento_id: string | null
          pagamento_status: string
          pagamento_txid: string | null
          pago_em: string | null
          pix_copia_cola: string | null
          pix_expira_em: string | null
          pix_qrcode: string | null
          problema: string | null
          regiao: string
          sintomas: string[]
          status: Database["public"]["Enums"]["atestado_status"]
          telefone: string
          texto_corpo: string | null
          updated_at: string
          validado_em: string | null
          validado_por: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          cep?: string | null
          cid?: string | null
          cidade?: string | null
          cliente_id?: string | null
          codigo?: string
          comprovante_pagamento?: string | null
          conferido?: boolean
          conferido_em?: string | null
          conferido_por?: string | null
          cpf?: string | null
          created_at?: string
          credito_usado?: number
          data_emissao?: string | null
          detalhes?: string | null
          diagnostico_previo?: string | null
          dias?: number
          email?: string | null
          emitido_em?: string | null
          endereco?: string | null
          estado?: string | null
          extras?: string[]
          hospital?: string | null
          id?: string
          inicio_sintomas?: string | null
          medico_crm?: string | null
          medico_nome?: string | null
          medico_uf?: string | null
          modelo_id?: string | null
          nascimento?: string | null
          observacoes_admin?: string | null
          operador_codigo?: string | null
          paciente_nome: string
          pagamento_id?: string | null
          pagamento_status?: string
          pagamento_txid?: string | null
          pago_em?: string | null
          pix_copia_cola?: string | null
          pix_expira_em?: string | null
          pix_qrcode?: string | null
          problema?: string | null
          regiao?: string
          sintomas?: string[]
          status?: Database["public"]["Enums"]["atestado_status"]
          telefone: string
          texto_corpo?: string | null
          updated_at?: string
          validado_em?: string | null
          validado_por?: string | null
          valor?: number
        }
        Update: {
          cep?: string | null
          cid?: string | null
          cidade?: string | null
          cliente_id?: string | null
          codigo?: string
          comprovante_pagamento?: string | null
          conferido?: boolean
          conferido_em?: string | null
          conferido_por?: string | null
          cpf?: string | null
          created_at?: string
          credito_usado?: number
          data_emissao?: string | null
          detalhes?: string | null
          diagnostico_previo?: string | null
          dias?: number
          email?: string | null
          emitido_em?: string | null
          endereco?: string | null
          estado?: string | null
          extras?: string[]
          hospital?: string | null
          id?: string
          inicio_sintomas?: string | null
          medico_crm?: string | null
          medico_nome?: string | null
          medico_uf?: string | null
          modelo_id?: string | null
          nascimento?: string | null
          observacoes_admin?: string | null
          operador_codigo?: string | null
          paciente_nome?: string
          pagamento_id?: string | null
          pagamento_status?: string
          pagamento_txid?: string | null
          pago_em?: string | null
          pix_copia_cola?: string | null
          pix_expira_em?: string | null
          pix_qrcode?: string | null
          problema?: string | null
          regiao?: string
          sintomas?: string[]
          status?: Database["public"]["Enums"]["atestado_status"]
          telefone?: string
          texto_corpo?: string | null
          updated_at?: string
          validado_em?: string | null
          validado_por?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "atestados_modelo_id_fkey"
            columns: ["modelo_id"]
            isOneToOne: false
            referencedRelation: "modelos_atestado"
            referencedColumns: ["id"]
          },
        ]
      }
      avaliacoes: {
        Row: {
          created_at: string
          id: string
          nome: string
          nota: number
          ordem: number
          tempo: string
          texto: string
          updated_at: string
          visivel: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          nota?: number
          ordem?: number
          tempo?: string
          texto: string
          updated_at?: string
          visivel?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          nota?: number
          ordem?: number
          tempo?: string
          texto?: string
          updated_at?: string
          visivel?: boolean
        }
        Relationships: []
      }
      avisos_crm: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          descricao: string
          id: string
          imagem: string | null
          titulo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          descricao?: string
          id?: string
          imagem?: string | null
          titulo: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          descricao?: string
          id?: string
          imagem?: string | null
          titulo?: string
        }
        Relationships: []
      }
      avisos_crm_lidos: {
        Row: {
          aviso_id: string
          lido_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aviso_id: string
          lido_em?: string
          user_id: string
        }
        Update: {
          aviso_id?: string
          lido_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_crm_lidos_aviso_id_fkey"
            columns: ["aviso_id"]
            isOneToOne: false
            referencedRelation: "avisos_crm"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes: {
        Row: {
          codigo_indicacao: string
          created_at: string
          desconto_cupom_pct: number
          email: string | null
          indicado_por: string | null
          nome: string | null
          saldo: number
          taxas_saque_creditadas: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          codigo_indicacao: string
          created_at?: string
          desconto_cupom_pct?: number
          email?: string | null
          indicado_por?: string | null
          nome?: string | null
          saldo?: number
          taxas_saque_creditadas?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          codigo_indicacao?: string
          created_at?: string
          desconto_cupom_pct?: number
          email?: string | null
          indicado_por?: string | null
          nome?: string | null
          saldo?: number
          taxas_saque_creditadas?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clientes_indicado_por_fkey"
            columns: ["indicado_por"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["user_id"]
          },
        ]
      }
      cobrancas_chat: {
        Row: {
          codigo: string
          conversa_id: string
          created_at: string
          descricao: string
          id: string
          operador_codigo: string | null
          pagamento_id: string | null
          pagamento_status: string
          pagamento_txid: string | null
          pago_em: string | null
          pix_copia_cola: string | null
          pix_expira_em: string | null
          pix_qrcode: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          codigo: string
          conversa_id: string
          created_at?: string
          descricao?: string
          id?: string
          operador_codigo?: string | null
          pagamento_id?: string | null
          pagamento_status?: string
          pagamento_txid?: string | null
          pago_em?: string | null
          pix_copia_cola?: string | null
          pix_expira_em?: string | null
          pix_qrcode?: string | null
          valor: number
        }
        Update: {
          codigo?: string
          conversa_id?: string
          created_at?: string
          descricao?: string
          id?: string
          operador_codigo?: string | null
          pagamento_id?: string | null
          pagamento_status?: string
          pagamento_txid?: string | null
          pago_em?: string | null
          pix_copia_cola?: string | null
          pix_expira_em?: string | null
          pix_qrcode?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "cobrancas_chat_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "conversas"
            referencedColumns: ["id"]
          },
        ]
      }
      conversas: {
        Row: {
          aguardando_atendente: boolean
          assumida_em: string | null
          atendente_pedido_em: string | null
          atestado_id: string | null
          canal: string
          cliente_id: string | null
          created_at: string
          encaminhamento_id: string | null
          finalizada_em: string | null
          id: string
          nome: string
          operador_codigo: string | null
          personalizado: boolean
          token_acesso: string | null
          ultima_mensagem_em: string
        }
        ComputedFields: never
        Insert: {
          aguardando_atendente?: boolean
          assumida_em?: string | null
          atendente_pedido_em?: string | null
          atestado_id?: string | null
          canal?: string
          cliente_id?: string | null
          created_at?: string
          encaminhamento_id?: string | null
          finalizada_em?: string | null
          id?: string
          nome?: string
          operador_codigo?: string | null
          personalizado?: boolean
          token_acesso?: string | null
          ultima_mensagem_em?: string
        }
        Update: {
          aguardando_atendente?: boolean
          assumida_em?: string | null
          atendente_pedido_em?: string | null
          atestado_id?: string | null
          canal?: string
          cliente_id?: string | null
          created_at?: string
          encaminhamento_id?: string | null
          finalizada_em?: string | null
          id?: string
          nome?: string
          operador_codigo?: string | null
          personalizado?: boolean
          token_acesso?: string | null
          ultima_mensagem_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversas_atestado_id_fkey"
            columns: ["atestado_id"]
            isOneToOne: false
            referencedRelation: "atestados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversas_encaminhamento_id_fkey"
            columns: ["encaminhamento_id"]
            isOneToOne: false
            referencedRelation: "encaminhamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      cupons: {
        Row: {
          ativo: boolean
          codigo: string
          created_at: string
          created_by: string | null
          id: string
          max_usos: number | null
          percentual: number
          titulo: string
          usos: number
          valido_ate: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          codigo: string
          created_at?: string
          created_by?: string | null
          id?: string
          max_usos?: number | null
          percentual: number
          titulo?: string
          usos?: number
          valido_ate?: string | null
        }
        Update: {
          ativo?: boolean
          codigo?: string
          created_at?: string
          created_by?: string | null
          id?: string
          max_usos?: number | null
          percentual?: number
          titulo?: string
          usos?: number
          valido_ate?: string | null
        }
        Relationships: []
      }
      cupons_resgates: {
        Row: {
          created_at: string
          cupom_id: string
          desconto_reais: number | null
          id: string
          pedido_codigo: string | null
          usado_em: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cupom_id: string
          desconto_reais?: number | null
          id?: string
          pedido_codigo?: string | null
          usado_em?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          cupom_id?: string
          desconto_reais?: number | null
          id?: string
          pedido_codigo?: string | null
          usado_em?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cupons_resgates_cupom_id_fkey"
            columns: ["cupom_id"]
            isOneToOne: false
            referencedRelation: "cupons"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos_historico: {
        Row: {
          canal: string
          cliente_id: string
          codigo_ref: string | null
          conversa_id: string | null
          created_at: string
          finalizada_em: string
          id: string
          operador_codigo: string | null
          pdf_anexo: string | null
          titulo: string
        }
        ComputedFields: never
        Insert: {
          canal?: string
          cliente_id: string
          codigo_ref?: string | null
          conversa_id?: string | null
          created_at?: string
          finalizada_em?: string
          id?: string
          operador_codigo?: string | null
          pdf_anexo?: string | null
          titulo: string
        }
        Update: {
          canal?: string
          cliente_id?: string
          codigo_ref?: string | null
          conversa_id?: string | null
          created_at?: string
          finalizada_em?: string
          id?: string
          operador_codigo?: string | null
          pdf_anexo?: string | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_historico_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "conversas"
            referencedColumns: ["id"]
          },
        ]
      }
      encaminhamentos: {
        Row: {
          cliente_id: string | null
          codigo: string
          consultorio: string
          conversa_id: string | null
          created_at: string
          data_emissao: string | null
          emitido_em: string | null
          endereco: string
          especialidade: string
          hospital: string | null
          id: string
          medico_crm: string
          medico_nome: string
          medico_uf: string
          paciente_cpf: string
          paciente_nome: string
          paciente_sexo: string
          status: string
          telefone: string
          texto_declaracao: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          codigo: string
          consultorio?: string
          conversa_id?: string | null
          created_at?: string
          data_emissao?: string | null
          emitido_em?: string | null
          endereco?: string
          especialidade?: string
          hospital?: string | null
          id?: string
          medico_crm?: string
          medico_nome?: string
          medico_uf?: string
          paciente_cpf?: string
          paciente_nome?: string
          paciente_sexo?: string
          status?: string
          telefone?: string
          texto_declaracao?: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string | null
          codigo?: string
          consultorio?: string
          conversa_id?: string | null
          created_at?: string
          data_emissao?: string | null
          emitido_em?: string | null
          endereco?: string
          especialidade?: string
          hospital?: string | null
          id?: string
          medico_crm?: string
          medico_nome?: string
          medico_uf?: string
          paciente_cpf?: string
          paciente_nome?: string
          paciente_sexo?: string
          status?: string
          telefone?: string
          texto_declaracao?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "encaminhamentos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["user_id"]
          },
        ]
      }
      indicacoes_ganhos: {
        Row: {
          atestado_id: string
          created_at: string
          id: string
          indicado_id: string
          indicador_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          atestado_id: string
          created_at?: string
          id?: string
          indicado_id: string
          indicador_id: string
          valor: number
        }
        Update: {
          atestado_id?: string
          created_at?: string
          id?: string
          indicado_id?: string
          indicador_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "indicacoes_ganhos_atestado_id_fkey"
            columns: ["atestado_id"]
            isOneToOne: true
            referencedRelation: "atestados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "indicacoes_ganhos_indicado_id_fkey"
            columns: ["indicado_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "indicacoes_ganhos_indicador_id_fkey"
            columns: ["indicador_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["user_id"]
          },
        ]
      }
      logos_hospitais: {
        Row: {
          created_at: string
          id: string
          nome: string
          ordem: number
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          ordem?: number
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
          url?: string
        }
        Relationships: []
      }
      mensagens_chat: {
        Row: {
          anexo: string | null
          autor: string
          autor_nome: string | null
          conversa_id: string
          created_at: string
          id: string
          imagem: string | null
          lida: boolean
          lida_paciente: boolean
          texto: string
        }
        ComputedFields: never
        Insert: {
          anexo?: string | null
          autor: string
          autor_nome?: string | null
          conversa_id: string
          created_at?: string
          id?: string
          imagem?: string | null
          lida?: boolean
          lida_paciente?: boolean
          texto: string
        }
        Update: {
          anexo?: string | null
          autor?: string
          autor_nome?: string | null
          conversa_id?: string
          created_at?: string
          id?: string
          imagem?: string | null
          lida?: boolean
          lida_paciente?: boolean
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_chat_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "conversas"
            referencedColumns: ["id"]
          },
        ]
      }
      modelos_atestado: {
        Row: {
          assinatura_url: string
          created_at: string
          hospital_nome: string
          id: string
          logo_url: string
          marca_texto: string
          medico_crm: string
          medico_nome: string
          medico_uf: string
          mostrar_assinatura: boolean
          mostrar_codigo: boolean
          mostrar_instituicao: boolean
          mostrar_qr: boolean
          nome: string
          nota_rodape: string
          ordem: number
          padrao: boolean
          qr_passos: string[]
          qr_titulo: string
          regiao: string
          rotulo_cid: string
          texto_codigo: string
          texto_corpo: string
          texto_local: string
          titulo: string
          updated_at: string
          visivel: boolean
        }
        ComputedFields: never
        Insert: {
          assinatura_url?: string
          created_at?: string
          hospital_nome?: string
          id?: string
          logo_url?: string
          marca_texto?: string
          medico_crm?: string
          medico_nome?: string
          medico_uf?: string
          mostrar_assinatura?: boolean
          mostrar_codigo?: boolean
          mostrar_instituicao?: boolean
          mostrar_qr?: boolean
          nome?: string
          nota_rodape?: string
          ordem?: number
          padrao?: boolean
          qr_passos?: string[]
          qr_titulo?: string
          regiao?: string
          rotulo_cid?: string
          texto_codigo?: string
          texto_corpo?: string
          texto_local?: string
          titulo?: string
          updated_at?: string
          visivel?: boolean
        }
        Update: {
          assinatura_url?: string
          created_at?: string
          hospital_nome?: string
          id?: string
          logo_url?: string
          marca_texto?: string
          medico_crm?: string
          medico_nome?: string
          medico_uf?: string
          mostrar_assinatura?: boolean
          mostrar_codigo?: boolean
          mostrar_instituicao?: boolean
          mostrar_qr?: boolean
          nome?: string
          nota_rodape?: string
          ordem?: number
          padrao?: boolean
          qr_passos?: string[]
          qr_titulo?: string
          regiao?: string
          rotulo_cid?: string
          texto_codigo?: string
          texto_corpo?: string
          texto_local?: string
          titulo?: string
          updated_at?: string
          visivel?: boolean
        }
        Relationships: []
      }
      operadores: {
        Row: {
          ativo: boolean
          codigo: string
          created_at: string
          email: string | null
          gateway_api_key: string
          gateway_webhook_secret: string
          id: string
          nome: string
          regiao: string
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          codigo: string
          created_at?: string
          email?: string | null
          gateway_api_key?: string
          gateway_webhook_secret?: string
          id?: string
          nome: string
          regiao?: string
          updated_at?: string
          whatsapp?: string
        }
        Update: {
          ativo?: boolean
          codigo?: string
          created_at?: string
          email?: string | null
          gateway_api_key?: string
          gateway_webhook_secret?: string
          id?: string
          nome?: string
          regiao?: string
          updated_at?: string
          whatsapp?: string
        }
        Relationships: []
      }
      precos_dias: {
        Row: {
          created_at: string
          destaque: boolean
          dias: number
          id: string
          ordem: number
          preco: number
          rotulo: string
          updated_at: string
          visivel: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destaque?: boolean
          dias: number
          id?: string
          ordem?: number
          preco?: number
          rotulo?: string
          updated_at?: string
          visivel?: boolean
        }
        Update: {
          created_at?: string
          destaque?: boolean
          dias?: number
          id?: string
          ordem?: number
          preco?: number
          rotulo?: string
          updated_at?: string
          visivel?: boolean
        }
        Relationships: []
      }
      saques: {
        Row: {
          atualizado_em: string
          chave_pix: string
          chave_tipo: string
          cliente_id: string
          created_at: string
          documento: string
          id: string
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          chave_pix: string
          chave_tipo?: string
          cliente_id: string
          created_at?: string
          documento: string
          id?: string
          status?: string
          valor: number
        }
        Update: {
          atualizado_em?: string
          chave_pix?: string
          chave_tipo?: string
          cliente_id?: string
          created_at?: string
          documento?: string
          id?: string
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "saques_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["user_id"]
          },
        ]
      }
      site_config: {
        Row: {
          avaliacoes_nota: number
          avaliacoes_total: number
          cid_para_todos: boolean
          clarity_id: string
          comunicado_ativo: boolean
          comunicado_botao: string
          comunicado_dominio: string
          comunicado_texto: string
          comunicado_titulo: string
          created_at: string
          email: string
          endereco: string
          ga_id: string
          google_ads_id: string
          google_ads_label: string
          gtm_id: string
          id: boolean
          indicacao_minimo: number
          indicacao_valor: number
          pagamento_pix_ativo: boolean
          rastreamento_ativo: boolean
          telefone: string
          updated_at: string
          utmify_ativo: boolean
          utmify_pixel_id: string
          whatsapp_mensagem: string
          whatsapp_numero: string
          whatsapp_pedidos: string
        }
        ComputedFields: never
        Insert: {
          avaliacoes_nota?: number
          avaliacoes_total?: number
          cid_para_todos?: boolean
          clarity_id?: string
          comunicado_ativo?: boolean
          comunicado_botao?: string
          comunicado_dominio?: string
          comunicado_texto?: string
          comunicado_titulo?: string
          created_at?: string
          email?: string
          endereco?: string
          ga_id?: string
          google_ads_id?: string
          google_ads_label?: string
          gtm_id?: string
          id?: boolean
          indicacao_minimo?: number
          indicacao_valor?: number
          pagamento_pix_ativo?: boolean
          rastreamento_ativo?: boolean
          telefone?: string
          updated_at?: string
          utmify_ativo?: boolean
          utmify_pixel_id?: string
          whatsapp_mensagem?: string
          whatsapp_numero?: string
          whatsapp_pedidos?: string
        }
        Update: {
          avaliacoes_nota?: number
          avaliacoes_total?: number
          cid_para_todos?: boolean
          clarity_id?: string
          comunicado_ativo?: boolean
          comunicado_botao?: string
          comunicado_dominio?: string
          comunicado_texto?: string
          comunicado_titulo?: string
          created_at?: string
          email?: string
          endereco?: string
          ga_id?: string
          google_ads_id?: string
          google_ads_label?: string
          gtm_id?: string
          id?: boolean
          indicacao_minimo?: number
          indicacao_valor?: number
          pagamento_pix_ativo?: boolean
          rastreamento_ativo?: boolean
          telefone?: string
          updated_at?: string
          utmify_ativo?: boolean
          utmify_pixel_id?: string
          whatsapp_mensagem?: string
          whatsapp_numero?: string
          whatsapp_pedidos?: string
        }
        Relationships: []
      }
      system_logs: {
        Row: {
          ator_email: string | null
          ator_id: string | null
          created_at: string
          descricao: string
          entidade: string | null
          entidade_id: string | null
          evento: string
          id: string
          meta: NonNullable<Json>
          nivel: string
        }
        ComputedFields: never
        Insert: {
          ator_email?: string | null
          ator_id?: string | null
          created_at?: string
          descricao?: string
          entidade?: string | null
          entidade_id?: string | null
          evento: string
          id?: string
          meta?: NonNullable<Json>
          nivel?: string
        }
        Update: {
          ator_email?: string | null
          ator_id?: string | null
          created_at?: string
          descricao?: string
          entidade?: string | null
          entidade_id?: string | null
          evento?: string
          id?: string
          meta?: NonNullable<Json>
          nivel?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      consultar_atestado: {
        Args: { _codigo: string }
        Returns: {
          cid: string
          codigo: string
          data_emissao: string
          dias: number
          inicio_sintomas: string
          medico_crm: string
          medico_nome: string
          modelo_id: string
          paciente_nome: string
          valido: boolean
        }[]
      }
      gerar_codigo_atestado: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      solicitar_saque: {
        Args: {
          p_chave_pix: string
          p_chave_tipo: string
          p_documento: string
          p_valor: number
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "operador"
      atestado_status: "pendente" | "validado" | "recusado" | "cancelado"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "operador"],
      atestado_status: ["pendente", "validado", "recusado", "cancelado"],
    },
  },
} as const
