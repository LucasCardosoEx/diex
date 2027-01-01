-- Recado para quem chama função de admin sem ser admin, e um freio contra rajada de pedidos. Pode rodar de novo.
create or replace function public.dx_zoeira() returns text
language sql volatile set search_path = public as $$
  select (array['Boa tentativa kkkkk', 'Boa tentativa kkkkk. Faltou só ser admin', 'Boa tentativa kkkkk. O banco te viu chegando',
    'Boa tentativa kkkkk. Isso não cai no ProvEx', 'Boa tentativa kkkkk. Volta pro tutorial'])[1 + floor(random() * 5)::int]
$$;
revoke all on function public.dx_zoeira() from public;
grant execute on function public.dx_zoeira() to authenticated;
-- só troca o texto do erro; a regra de quem pode continua a mesma
do $m$ declare f record; d text; begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prolang = (select oid from pg_language where lanname = 'plpgsql')
    and p.prosrc ~ 'raise exception ''(Só o admin\.|Só o admin pode fazer isso\.|Só quem organiza pode fazer isso\.)''' loop
    d := regexp_replace(pg_get_functiondef(f.oid), 'raise exception ''(Só o admin\.|Só o admin pode fazer isso\.|Só quem organiza pode fazer isso\.)''', 'raise exception ''%'', public.dx_zoeira()', 'g');
    execute d;
  end loop;
end $m$;

-- freio: no máximo 150 gravações por minuto por pessoa (votar em tudo usa umas 30)
create table if not exists public.dx_freio (pessoa uuid primary key, minuto timestamptz not null, n int not null);
alter table public.dx_freio enable row level security;
revoke all on public.dx_freio from anon, authenticated;
create or replace function public.dx_frear() returns trigger
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); q int;
begin
  if eu is null or eh_admin() then return null; end if;
  insert into dx_freio as f values (eu, date_trunc('minute', clock_timestamp()), 1)
  on conflict (pessoa) do update set n = case when f.minuto = excluded.minuto then f.n + 1 else 1 end, minuto = excluded.minuto
  returning n into q;
  if q > 150 then raise exception 'Calma, The Flash kkkkk. Espera um minuto e tenta de novo.'; end if;
  return null;
end $$;
revoke all on function public.dx_frear() from public, anon, authenticated;
do $t$ declare t text; begin
  foreach t in array array['aw_votos', 'aw_bingo', 'rz_votos', 'rz_apoios', 'rz_escolhas', 'rz_sugestoes', 'dx_pessoas', 'ao_sugestoes', 'ao_pedidos', 'ao_participantes', 'ao_pares', 'perfis'] loop
    if to_regclass('public.' || t) is not null then
      execute format('create or replace trigger a_freio before insert or update or delete on public.%I for each statement execute function public.dx_frear()', t);
    end if;
  end loop;
end $t$;
notify pgrst, 'reload schema';
