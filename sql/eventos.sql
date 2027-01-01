-- Início: próximos eventos (1º de Abril, Cineshow...). Só acrescenta. Pode rodar de novo.
create table if not exists public.dx_eventos (
  id bigint generated always as identity primary key,
  nome text not null unique check (char_length(nome) between 2 and 60),
  texto text not null default '' check (char_length(texto) <= 160),
  dia date not null,                       -- nos semanais, qualquer data que caia no dia certo
  hora time,                               -- horário de Brasília; vazio = ainda sem hora
  semanal boolean not null default false,
  link text not null default '' check (link = '' or link ~ '^https://' and char_length(link) <= 300)
);
alter table public.dx_eventos enable row level security;
do $p$ begin
  if not exists (select 1 from pg_policies where tablename = 'dx_eventos') then
    create policy "eventos visiveis" on public.dx_eventos for select using (true);
  end if;
end $p$;
revoke all on public.dx_eventos from anon, authenticated;
grant select on public.dx_eventos to anon, authenticated;

create or replace function public.dx_salvar_evento(p_id bigint, p_nome text, p_texto text, p_dia date, p_hora time, p_semanal boolean, p_link text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  if p_dia is null then raise exception 'Escolha a data do evento.'; end if;
  if coalesce(btrim(p_link), '') <> '' and btrim(p_link) !~ '^https://' then raise exception 'O link precisa começar com https://'; end if;
  if p_id is null then
    insert into dx_eventos (nome, texto, dia, hora, semanal, link) values (btrim(p_nome), btrim(coalesce(p_texto, '')), p_dia, p_hora, coalesce(p_semanal, false), btrim(coalesce(p_link, '')));
  else
    update dx_eventos set nome = btrim(p_nome), texto = btrim(coalesce(p_texto, '')), dia = p_dia, hora = p_hora, semanal = coalesce(p_semanal, false), link = btrim(coalesce(p_link, '')) where id = p_id;
  end if;
exception when unique_violation then raise exception 'Já existe um evento com esse nome.';
end $$;
create or replace function public.dx_apagar_evento(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  delete from dx_eventos where id = p_id;
end $$;
revoke all on function public.dx_salvar_evento(bigint, text, text, date, time, boolean, text), public.dx_apagar_evento(bigint) from public, anon;
grant execute on function public.dx_salvar_evento(bigint, text, text, date, time, boolean, text), public.dx_apagar_evento(bigint) to authenticated;

insert into public.dx_eventos (nome, texto, dia, semanal, link) values
  ('Cineshow DiEx', 'A sessão de filme da galera, toda sexta para sábado.', '2027-01-01', true, 'https://app.notion.com/p/Cineshow-DiEx-Toda-sexta-pra-s-bado-3f34d6e173a380fab345f3d252d4ed45'),
  ('Jogo Underground Aleatório', 'Você ganha um jogo. O desafio é descobrir quem deu.', '2027-04-01', false, '')
on conflict (nome) do nothing;
notify pgrst, 'reload schema';
