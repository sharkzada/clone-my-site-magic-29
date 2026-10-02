create or replace function public.solicitar_saque(p_valor numeric, p_chave_tipo text, p_chave_pix text, p_documento text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _saldo numeric;
  _id uuid;
begin
  if auth.uid() is null then
    raise exception 'Não autenticado';
  end if;

  -- Permite saques a partir de R$ 16,00 (R$ 15,00 do Pix + R$ 1,00 da taxa)
  if p_valor is null or p_valor < 16 then
    raise exception 'O valor mínimo total para saque é R$ 16,00 (R$ 15,00 do saque + R$ 1,00 da taxa).';
  end if;

  if p_valor > 5000 then
    raise exception 'O valor máximo por saque é R$ 5.000,00.';
  end if;

  if length(trim(coalesce(p_chave_pix, ''))) < 5 then
    raise exception 'Informe uma chave PIX válida.';
  end if;

  if length(regexp_replace(coalesce(p_documento, ''), '\D', '', 'g')) not in (11, 14) then
    raise exception 'Informe o CPF ou CNPJ do titular da chave.';
  end if;

  -- Debita exatamente o valor total digitado (ex: R$ 16,00)
  update public.clientes
     set saldo = round(saldo - p_valor, 2)
   where user_id = auth.uid()
     and saldo >= p_valor
  returning saldo into _saldo;

  if not found then
    raise exception 'Saldo insuficiente para este saque.';
  end if;

  -- Regista o saque com o valor total
  insert into public.saques (cliente_id, valor, chave_tipo, chave_pix, documento)
  values (auth.uid(), p_valor, left(trim(p_chave_tipo), 20), left(trim(p_chave_pix), 140), left(trim(p_documento), 18))
  returning id into _id;

  return _id;
end;
$$;