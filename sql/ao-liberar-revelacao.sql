-- Amigo Oculto: depois de revelar, só o admin vê, até ele liberar para todo mundo. Pode rodar de novo.
do $m$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ao_edicoes' and column_name = 'liberada') then
    alter table public.ao_edicoes add column liberada boolean not null default false;
    update public.ao_edicoes set liberada = true where fase = 'encerrado'; -- as que já foram reveladas seguem abertas
  end if;
end $m$;

-- a edição já pode ser vista por quem está perguntando?
create or replace function public.ao_visivel(p_ano int) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select fase = 'encerrado' and (liberada or eh_admin()) from ao_edicoes where ano = p_ano), false)
$$;
grant execute on function public.ao_visivel(int) to anon, authenticated;

-- pares, sugestões, capas e prints: antes de liberar, cada um só vê o que é seu
alter policy "ve o proprio par" on public.ao_pares using (quem = auth.uid() or ao_visivel(ano));
alter policy "ve as proprias sugestoes" on public.ao_sugestoes using (autor = auth.uid() or ao_visivel(ano));
create or replace function public.ao_pode_ver_capa(nome text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare eu uuid := auth.uid(); v_ano int := ao_ano_do_arquivo(nome);
begin
  return eu is not null and v_ano is not null and (split_part(nome, '/', 2) = eu::text or ao_visivel(v_ano));
end $$;
create or replace function public.ao_pode_ver_print(nome text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare eu uuid := auth.uid(); v_ano int := ao_ano_do_arquivo(nome);
begin
  return eu is not null and v_ano is not null and (split_part(nome, '/', 2) = eu::text or ao_visivel(v_ano));
end $$;

-- Discord: relatório, capas públicas e resultado só depois de liberar
create or replace function ao_bot.edicao_revelada(p_ano int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from ao_edicoes where ano = p_ano and fase = 'encerrado' and liberada)
      or exists (select 1 from ao_historico where ano = p_ano)
$$;
do $m$ declare f text; g text; begin
  f := pg_get_functiondef('public.ao_postar_resultado(int)'::regprocedure);
  if f not like '%e.liberada%' then
    g := replace(f, 'select * into aj from', 'if not e.liberada then raise exception ''Libere a revelação para todo mundo antes de postar.''; end if;' || chr(10) || '  select * into aj from');
    if g = f then raise exception 'ao_postar_resultado mudou, confira'; end if;
    execute g;
  end if;
end $m$;

create or replace function public.ao_liberar_revelacao(p_ano int, p_liberar boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin.'; end if;
  if ao_fase(p_ano) is distinct from 'encerrado' then raise exception 'Essa edição ainda não foi revelada.'; end if;
  update ao_edicoes set liberada = p_liberar, versao = versao + 1 where ano = p_ano;
end $$;
revoke all on function public.ao_liberar_revelacao(int, boolean) from public, anon;
grant execute on function public.ao_liberar_revelacao(int, boolean) to authenticated;
notify pgrst, 'reload schema';
