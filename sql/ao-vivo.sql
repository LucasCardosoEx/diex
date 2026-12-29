-- Sinal de "mudou algo", para as páginas se atualizarem sozinhas. Guarda só um contador: nunca quem fez nem o quê.
-- Só acrescenta. Pode rodar de novo.
create table if not exists public.dx_pulso (tema text primary key, n bigint not null default 0);
insert into public.dx_pulso (tema) values ('dx'), ('aw'), ('rz'), ('rz-secreto') on conflict do nothing;
alter table public.dx_pulso enable row level security;
revoke all on public.dx_pulso from public, anon, authenticated;
grant select on public.dx_pulso to anon, authenticated;
do $$ begin
  create policy "leitura" on public.dx_pulso for select using (tema <> 'rz-secreto' or (select public.rz_ve_votos()));
exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.dx_pulso; exception when duplicate_object then null; end $$;

create or replace function public.dx_pulsar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update dx_pulso set n = n + 1 where tema = tg_argv[0];
  return null;
end $$;
revoke all on function public.dx_pulsar() from public, anon, authenticated;

create or replace trigger pulso after insert or update or delete on public.dx_ganhos     for each statement execute function public.dx_pulsar('dx');
create or replace trigger pulso after insert or update or delete on public.dx_feitos     for each statement execute function public.dx_pulsar('dx');
create or replace trigger pulso after insert or update or delete on public.aw_categorias for each statement execute function public.dx_pulsar('aw');
create or replace trigger pulso after insert or update or delete on public.aw_indicados  for each statement execute function public.dx_pulsar('aw');
create or replace trigger pulso after insert or update or delete on public.aw_fichas     for each statement execute function public.dx_pulsar('aw');
create or replace trigger pulso after insert or update or delete on public.rz_categorias for each statement execute function public.dx_pulsar('rz');
create or replace trigger pulso after insert or update or delete on public.rz_fichas     for each statement execute function public.dx_pulsar('rz');
create or replace trigger pulso after insert or update or delete on public.rz_apoios     for each statement execute function public.dx_pulsar('rz-secreto');
create or replace trigger pulso after insert or update or delete on public.rz_escolhas   for each statement execute function public.dx_pulsar('rz-secreto');
-- cada visita regrava a própria pessoa: só avisa quando algo que aparece na tela mudou
create or replace trigger pulso_novo after insert on public.dx_pessoas for each row execute function public.dx_pulsar('dx');
create or replace trigger pulso_muda after update on public.dx_pessoas for each row
  when ((old.nick, old.avatar, old.slug, old.bio, old.jogo, old.titulo, old.visivel, old.vitrine, old.guardados)
        is distinct from (new.nick, new.avatar, new.slug, new.bio, new.jogo, new.titulo, new.visivel, new.vitrine, new.guardados))
  execute function public.dx_pulsar('dx');
notify pgrst, 'reload schema';
select count(*) sinais from public.dx_pulso;
