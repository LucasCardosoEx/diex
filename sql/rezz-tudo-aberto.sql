-- Rezz Academy Awards: uma etapa só. Aberta, a galera sugere e vota em tudo; fechou, o dono aprova os filmes e escolhe os vencedores.
-- Só troca funções. Pode rodar de novo.
-- 'indicados' é o nome interno de "aberta"
create or replace function public.rz_fase(p_ano int) returns text
language sql stable security definer set search_path = public as $$
  select case when fechada then 'fechada'
    when votacao_aberta and (votacao_ate is null or now() < votacao_ate) then 'indicados'
    else 'encerrada' end
  from rz_edicoes where ano = p_ano;
$$;
create or replace function public.rz_exige(p_ano int, p_fases text[]) returns void
language plpgsql stable security definer set search_path = public as $$
declare f text := rz_fase(p_ano);
begin
  if not rz_organiza() then raise exception 'Só quem organiza pode fazer isso.'; end if;
  if f is null then raise exception 'Essa edição não existe.'; end if;
  if not f = any (p_fases) then
    raise exception '%', case f when 'fechada' then 'A edição ' || p_ano || ' está fechada e não muda mais.'
      when 'indicados' then 'Feche a votação primeiro.' else 'A votação já fechou.' end;
  end if;
end $$;
create or replace function public.rz_votar(p_ano int, p_categoria text, p_indicado text) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := rz_eu();
begin
  if eu is null then raise exception 'Entre com o Discord para votar.'; end if;
  if rz_fase(p_ano) is distinct from 'indicados' then raise exception 'A votação já fechou.'; end if;
  if exists (select 1 from rz_categorias where ano = p_ano and id = p_categoria and modo = 'indicacao') then raise exception 'Aqui o voto é pela estrela de vencedor.'; end if;
  if p_indicado is null then
    delete from rz_votos where ano = p_ano and pessoa = eu and categoria = p_categoria;
    return;
  end if;
  if not exists (select 1 from rz_indicados where ano = p_ano and categoria = p_categoria and indicado = p_indicado) then
    raise exception 'Esse indicado não está nesta categoria.';
  end if;
  insert into rz_votos (ano, pessoa, categoria, indicado, votado_em) values (p_ano, eu, p_categoria, p_indicado, now())
  on conflict (ano, pessoa, categoria) do update set indicado = excluded.indicado, votado_em = now();
end $$;
create or replace function public.rz_salvar_datas(p_ano int, p_indicados_ate timestamptz, p_votacao_ate timestamptz, p_aberta boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rz_exige(p_ano, array['indicados','encerrada']);
  update rz_edicoes set indicados_ate = null, votacao_ate = p_votacao_ate, votacao_aberta = coalesce(p_aberta, true) where ano = p_ano;
end $$;

-- tirar um indicado leva os votos dele (com cópia em ev_lixeira); quem é o vencedor escolhido não sai
create or replace function public.rz_leva_votos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from rz_vencedores where ano = old.ano and categoria = old.categoria and indicado = old.indicado) then
      raise exception 'Esse é o vencedor escolhido. Troque o vencedor antes de tirar.';
    end if;
    insert into ev_lixeira (evento, ano, dados)
      select 'rz', old.ano, jsonb_build_object('tirou_indicado', jsonb_agg(v)) from rz_votos v
      where ano = old.ano and categoria = old.categoria and indicado = old.indicado having count(*) > 0;
    delete from rz_votos where ano = old.ano and categoria = old.categoria and indicado = old.indicado;
    return old;
  end if;
  insert into rz_votos (ano, pessoa, categoria, indicado)
    select e.ano, e.pessoa, e.categoria, new.indicado from rz_escolhas e join rz_sugestoes s on s.id = e.sugestao
    where s.ano = new.ano and s.categoria = new.categoria and 'x-' || s.chave = new.indicado on conflict do nothing;
  return null;
end $$;

-- as funções que apagam em bloco param se mais alguém já votou; as das sugestões passam a valer também depois de fechar
do $$ declare n text; f text; begin
  foreach n in array array['rz_sug_mover','rz_sug_renomear','rz_sug_apagar'] loop
    f := pg_get_functiondef((select oid from pg_proc where pronamespace = 'public'::regnamespace and proname = n));
    execute replace(f, 'array[''indicados'']', 'array[''indicados'',''encerrada'']');
  end loop;
  f := pg_get_functiondef('public.rz_sug_imagem(bigint,text)'::regprocedure);
  execute replace(f, 'if rz_fase(s.ano) is distinct from ''indicados'' then', 'if rz_fase(s.ano) is distinct from ''indicados'' and not (org and rz_fase(s.ano) = ''encerrada'') then');
  f := pg_get_functiondef('public.rz_limpar_indicados(int,text)'::regprocedure);
  if f not like '%já votou%' then
    execute replace(f, 'perform rz_exige(p_ano, array[''indicados'']);', 'perform rz_exige(p_ano, array[''indicados'']);
  if exists (select 1 from rz_votos where ano = p_ano and (p_categoria is null or categoria = p_categoria) and pessoa is distinct from rz_eu()) then raise exception ''Mais alguém já votou aqui. Tire um por um.''; end if;');
  end if;
  f := pg_get_functiondef('public.rz_apagar_categoria(int,text)'::regprocedure);
  if f not like '%já votou%' then
    execute replace(f, 'perform rz_exige(p_ano, array[''indicados'']);', 'perform rz_exige(p_ano, array[''indicados'']);
  if exists (select 1 from rz_votos where ano = p_ano and categoria = p_id and pessoa is distinct from rz_eu()) then raise exception ''Mais alguém já votou nesta categoria.''; end if;');
  end if;
  f := pg_get_functiondef('public.rz_salvar_categoria(int,text,text,text,int,text)'::regprocedure);
  if f not like '%já tem votos%' then
    execute replace(f, 'perform rz_exige(p_ano, array[''indicados'']);', 'perform rz_exige(p_ano, array[''indicados'']);
  if exists (select 1 from rz_categorias where ano = p_ano and id = p_id and modo <> p_modo) and exists (select 1 from rz_votos where ano = p_ano and categoria = p_id) then raise exception ''Esta categoria já tem votos: não dá para trocar o tipo.''; end if;');
  end if;
end $$;
-- não existe mais etapa para onde voltar: reabrir a votação mantém todos os votos
revoke all on function public.rz_voltar(int, boolean) from public, anon, authenticated;
notify pgrst, 'reload schema';
select ano, public.rz_fase(ano) etapa from public.rz_edicoes;
