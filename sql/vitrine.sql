-- Vitrine do perfil: ordem das cartas e quais ficam guardadas.
-- Só acrescenta. Pode rodar de novo.
alter table public.dx_pessoas add column if not exists vitrine   text[] not null default '{}';
alter table public.dx_pessoas add column if not exists guardados text[] not null default '{}';
grant select (vitrine, guardados) on public.dx_pessoas to anon, authenticated;

-- guarda só feitos que a pessoa realmente tem, sem repetir
create or replace function public.dx_salvar_vitrine(p_vitrine text[], p_guardados text[]) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid;
begin
  select id into eu from dx_pessoas where user_id = auth.uid();
  if eu is null then raise exception 'Entre com o Discord.'; end if;
  if cardinality(p_vitrine) > 500 or cardinality(p_guardados) > 500 then raise exception 'Lista grande demais.'; end if;
  update dx_pessoas set
    vitrine = coalesce((select array_agg(f order by n) from (
      select f, min(n) n from unnest(p_vitrine) with ordinality x(f, n)
      where f in (select feito from dx_ganhos where pessoa = eu) group by f) a), '{}'),
    guardados = coalesce((select array_agg(f order by n) from (
      select f, min(n) n from unnest(p_guardados) with ordinality x(f, n)
      where f in (select feito from dx_ganhos where pessoa = eu) and not f = any (coalesce(p_vitrine, '{}')) group by f) a), '{}')
  where id = eu;
end $$;
revoke all on function public.dx_salvar_vitrine(text[], text[]) from public, anon;
grant execute on function public.dx_salvar_vitrine(text[], text[]) to authenticated;
notify pgrst, 'reload schema';
