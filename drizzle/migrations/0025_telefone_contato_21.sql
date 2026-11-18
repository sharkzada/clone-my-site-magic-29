-- Atualiza telefone/WhatsApp de contato (DDD 21) no site_config.
-- Rode no Supabase SQL Editor se a alteração não refletir no site ao vivo.

UPDATE public.site_config
SET
  telefone = '(21) 97924-0665',
  whatsapp_numero = '5521979240665',
  whatsapp_pedidos = '5521979240665',
  updated_at = now();
