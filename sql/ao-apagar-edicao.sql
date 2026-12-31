-- Amigo Oculto: apagar uma edição em andamento. Só acrescenta uma função. Pode rodar de novo.
create or replace function public.ao_apagar_edicao(p_ano int) returns void
language plpgsql security definer set search_path = public as $$
declare e ao_edicoes; eu uuid := auth.uid();
begin
  if not eh_admin() then raise exception 'Só o admin.'; end if;
  select * into e from ao_edicoes where ano = p_ano for update;
  if not found then raise exception 'Essa edição não existe.'; end if;
  if e.fase = 'encerrado' then raise exception 'Essa edição já foi revelada e faz parte do histórico.'; end if;
  if exists (select 1 from ao_participantes where ano = p_ano and user_id <> eu)
     or exists (select 1 from ao_pedidos where ano = p_ano and user_id <> eu) then
    raise exception 'Outras pessoas já participam desta edição.';
  end if;
  -- cópia que só o painel do Supabase lê
  insert into ev_lixeira (evento, ano, quem, dados) values ('ao', p_ano, eu, jsonb_build_object(
    'edicao', to_jsonb(e),
    'participantes', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from ao_participantes x where ano = p_ano),
    'sugestoes', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from ao_sugestoes x where ano = p_ano)));
  delete from ao_edicoes where ano = p_ano; -- o resto da edição sai junto
  -- se a mesma edição for aberta de novo, o bot pode anunciar outra vez
  if to_regclass('ao_bot.enviados') is not null then
    delete from ao_bot.enviados where chave = 'abertura-' || p_ano or chave like '%-' || p_ano || '-%';
  end if;
end $$;
revoke all on function public.ao_apagar_edicao(int) from public, anon;
grant execute on function public.ao_apagar_edicao(int) to authenticated;
notify pgrst, 'reload schema';

select 'pronto' as resultado, (select count(*) from ao_edicoes) as edicoes;
