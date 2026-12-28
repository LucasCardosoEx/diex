-- Voltar uma edição aberta para a etapa de indicados, nos dois eventos (aw_ e rz_).
-- Tudo o que sai vai antes para ev_lixeira, que só o painel do Supabase lê.
create table if not exists public.ev_lixeira (
  id bigint generated always as identity primary key,
  evento text not null, ano int not null, quem uuid default auth.uid(),
  quando timestamptz not null default now(), dados jsonb not null
);
alter table public.ev_lixeira enable row level security;
revoke all on public.ev_lixeira from public, anon, authenticated;

create or replace function public.aw_voltar(p_ano int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform aw_exige(p_ano, array['votacao','encerrada']);
  insert into ev_lixeira (evento, ano, dados) values ('aw', p_ano, jsonb_build_object(
    'votos', (select jsonb_agg(v) from aw_votos v where ano = p_ano),
    'vencedores', (select jsonb_agg(v) from aw_vencedores v where ano = p_ano)));
  delete from aw_vencedores where ano = p_ano;
  delete from aw_votos where ano = p_ano;
  update aw_edicoes set indicados_ate = null, votacao_aberta = true,
    votacao_ate = case when votacao_ate > now() then votacao_ate end where ano = p_ano;
end $$;

-- p_zerar: apaga também as sugestões da galera e os indicados que saíram delas
create or replace function public.rz_voltar(p_ano int, p_zerar boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rz_exige(p_ano, case when p_zerar then array['indicados','votacao','encerrada'] else array['votacao','encerrada'] end);
  insert into ev_lixeira (evento, ano, dados) values ('rz', p_ano, jsonb_build_object(
    'votos', (select jsonb_agg(v) from rz_votos v where ano = p_ano),
    'vencedores', (select jsonb_agg(v) from rz_vencedores v where ano = p_ano)) || case when p_zerar then jsonb_build_object(
    'sugestoes', (select jsonb_agg(v) from rz_sugestoes v where ano = p_ano),
    'apoios', (select jsonb_agg(v) from rz_apoios v where ano = p_ano),
    'citacoes', (select jsonb_agg(v) from rz_citacoes v where ano = p_ano)) else '{}' end);
  delete from rz_vencedores where ano = p_ano;
  delete from rz_votos where ano = p_ano;
  if p_zerar then
    delete from rz_indicados i using rz_categorias c
      where i.ano = p_ano and c.ano = i.ano and c.id = i.categoria and c.modo = 'indicacao';
    delete from rz_sugestoes where ano = p_ano;
    delete from rz_citacoes where ano = p_ano;
  end if;
  update rz_edicoes set indicados_ate = null, votacao_aberta = true,
    votacao_ate = case when votacao_ate > now() then votacao_ate end where ano = p_ano;
end $$;
revoke all on function public.aw_voltar(int), public.rz_voltar(int, boolean) from public, anon;
grant execute on function public.aw_voltar(int), public.rz_voltar(int, boolean) to authenticated;
notify pgrst, 'reload schema';
