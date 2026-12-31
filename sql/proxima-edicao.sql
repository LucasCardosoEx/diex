-- DiEx Awards e Rezz Academy Awards: só abre a próxima edição, nunca um ano que já passou. Pode rodar de novo.
create or replace function public.dx_exige_proxima(p_ano int, p_ultima int) returns void
language plpgsql stable set search_path = public as $$
begin
  if p_ano is null or p_ano <= coalesce(p_ultima, 0) then
    raise exception 'A última edição foi a de %. Só dá para abrir a próxima.', p_ultima;
  end if;
  if p_ano > greatest(extract(year from now())::int, coalesce(p_ultima, 0)) + 1 then raise exception 'Esse ano ainda está longe.'; end if;
end $$;
revoke all on function public.dx_exige_proxima(int, int) from public, anon, authenticated;

create or replace function public.dx_trava_ano() returns trigger
language plpgsql security definer set search_path = public as $$
declare ultima int;
begin
  execute format('select max(ano) from public.%I', tg_table_name) into ultima;
  perform dx_exige_proxima(new.ano, ultima);
  return new;
end $$;
revoke all on function public.dx_trava_ano() from public, anon, authenticated;
create or replace trigger aw_so_proxima before insert on public.aw_edicoes for each row execute function public.dx_trava_ano();
create or replace trigger rz_so_proxima before insert on public.rz_edicoes for each row execute function public.dx_trava_ano();
notify pgrst, 'reload schema';
