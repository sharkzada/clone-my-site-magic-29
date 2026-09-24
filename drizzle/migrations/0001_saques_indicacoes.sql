-- Tabela de saques do saldo de indicação
create table public.saques (
    id uuid primary key default gen_random_uuid(),
    cliente_id uuid not null references public.clientes(user_id) on delete cascade,
    valor numeric not null,
    chave_tipo text not null default 'CPF',
    chave_pix text not null,
    documento text not null,
    status text not null default 'pendente',
    created_at timestamptz not null default now(),
    atualizado_em timestamptz not null default now()
);

grant select, insert on public.saques to authenticated;
grant all on public.saques to service_role;

alter table public.saques enable row level security;

create policy "Cliente ve seus proprios saques"
on public.saques for select to authenticated
using (cliente_id = auth.uid());

create policy "Equipe ve todos os saques"
on public.saques for select to authenticated
using (public.is_staff(auth.uid()));

create trigger saques_updated_at before update on public.saques
for each row execute function public.set_updated_at();

-- Solicitação de saque atômica: valida mínimo de R$ 15, debita o saldo e registra.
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
  if p_valor is null or p_valor < 15 then
    raise exception 'O valor mínimo para saque é R$ 15,00.';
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

  update public.clientes
     set saldo = round(saldo - p_valor, 2)
   where user_id = auth.uid()
     and saldo >= p_valor
  returning saldo into _saldo;

  if not found then
    raise exception 'Saldo insuficiente para este saque.';
  end if;

  insert into public.saques (cliente_id, valor, chave_tipo, chave_pix, documento)
  values (auth.uid(), p_valor, left(trim(p_chave_tipo), 20), left(trim(p_chave_pix), 140), left(trim(p_documento), 18))
  returning id into _id;

  return _id;
end;
$$;

-- Estorno quando um saque é recusado: devolve o valor ao saldo uma única vez.
create or replace function public.estornar_saque()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if NEW.status = 'recusado' and OLD.status is distinct from 'recusado' then
    update public.clientes set saldo = round(saldo + OLD.valor, 2) where user_id = OLD.cliente_id;
  end if;
  return NEW;
end;
$$;

create trigger saques_estorno after update on public.saques
for each row execute function public.estornar_saque();