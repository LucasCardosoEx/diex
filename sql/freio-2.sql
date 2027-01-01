-- Freio contra spam, parte 2 (01/01/2027). Pode rodar de novo.
-- Além das 150 gravações por minuto, no máximo 600 por hora por pessoa. Quem passa disso só volta na hora seguinte.
alter table public.dx_freio add column if not exists hora timestamptz not null default '-infinity';
alter table public.dx_freio add column if not exists nh int not null default 0;
create or replace function public.dx_frear() returns trigger
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); q int; qh int; m timestamptz := date_trunc('minute', clock_timestamp()); h timestamptz := date_trunc('hour', clock_timestamp());
begin
  if eu is null or eh_admin() then return null; end if;
  insert into dx_freio as f (pessoa, minuto, n, hora, nh) values (eu, m, 1, h, 1)
  on conflict (pessoa) do update set
    n  = case when f.minuto = excluded.minuto then f.n + 1 else 1 end, minuto = excluded.minuto,
    nh = case when f.hora = excluded.hora then f.nh + 1 else 1 end, hora = excluded.hora
  returning n, nh into q, qh;
  if qh > 600 then raise exception 'Já deu por agora, né kkkkk. Volta daqui a uma hora.'; end if;
  if q > 150 then raise exception 'Calma, The Flash kkkkk. Espera um minuto e tenta de novo.'; end if;
  return null;
end $$;

-- "estou online": no máximo uma gravação a cada 2 segundos por pessoa; o excesso é ignorado
create or replace function public.online_carimbo() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.visto_em > now() - interval '2 seconds' then return null; end if;
  new.visto_em := now();
  new.pagina := left(coalesce(new.pagina, ''), 80);
  return new;
end $$;
