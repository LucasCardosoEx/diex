-- Rezz Academy Awards: abrir edição mesmo sem nenhuma anterior, e voto só no que ainda espera aprovação.
-- Só troca funções. Pode rodar de novo.
create or replace function public.rz_abrir_edicao(p_ano int, p_nome text, p_indicados_ate timestamptz, p_votacao_ate timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare base int;
begin
  if not rz_organiza() then raise exception 'Só quem organiza pode fazer isso.'; end if;
  if exists (select 1 from rz_edicoes where ano = p_ano) then raise exception 'A edição % já existe.', p_ano; end if;
  if exists (select 1 from rz_edicoes where not fechada) then raise exception 'Feche a edição atual antes de abrir outra.'; end if;
  if p_indicados_ate is not null and p_votacao_ate <= p_indicados_ate then raise exception 'A votação precisa terminar depois do fechamento dos indicados.'; end if;
  select max(ano) into base from rz_edicoes;
  insert into rz_edicoes (ano, nome, indicados_ate, votacao_ate)
  values (p_ano, coalesce(nullif(btrim(p_nome), ''), 'Rezz Academy Awards ' || p_ano), p_indicados_ate, p_votacao_ate);
  insert into rz_categorias select p_ano, id, nome, descricao, ordem, modo from rz_categorias where ano = base;
  if base is null then
    insert into rz_categorias (ano, id, nome, descricao, ordem, modo) values
      (p_ano, 'melhor-filme', 'Melhor Filme', 'Sugira um filme do ano e vote nos dos outros. Os aprovados viram indicados.', 901, 'indicacao'),
      (p_ano, 'melhor-ator',  'Melhor Ator',  'Sugira um ator do ano e vote nos dos outros. Os aprovados viram indicados.', 902, 'indicacao');
  end if;
end $$;

-- 4 votos por categoria, só entre as que esperam: aprovou ou ficou de fora, o voto volta para a pessoa
create or replace function public.rz_apoiar(p_id bigint, p_sim boolean) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := rz_eu(); s rz_sugestoes;
begin
  if eu is null then raise exception 'Entre com o Discord para votar.'; end if;
  select * into s from rz_sugestoes where id = p_id;
  if s.id is null then raise exception 'Essa sugestão não existe mais.'; end if;
  if rz_fase(s.ano) is distinct from 'indicados' then raise exception 'As sugestões já encerraram.'; end if;
  if s.fora then raise exception '"%" ficou de fora.', s.titulo; end if;
  if exists (select 1 from rz_indicados where ano = s.ano and categoria = s.categoria and indicado = 'x-' || s.chave) then
    raise exception '"%" já é um dos indicados.', s.titulo;
  end if;
  perform pg_advisory_xact_lock(hashtext(eu::text));
  if not p_sim then
    delete from rz_apoios where sugestao = p_id and pessoa = eu;
    if s.autor = eu and not exists (select 1 from rz_apoios where sugestao = p_id) then -- quem sugeriu desistiu e ninguém mais apoiou
      delete from rz_sugestoes where id = p_id;
    end if;
    return;
  end if;
  if exists (select 1 from rz_apoios where sugestao = p_id and pessoa = eu) then return; end if;
  if (select count(*) from rz_apoios a join rz_sugestoes x on x.id = a.sugestao
      where a.pessoa = eu and x.ano = s.ano and x.categoria = s.categoria and not x.fora
        and not exists (select 1 from rz_indicados i where i.ano = x.ano and i.categoria = x.categoria and i.indicado = 'x-' || x.chave)) >= 4 then
    raise exception 'Você já usou seus 4 votos aqui. Tire um para votar em outro.';
  end if;
  insert into rz_apoios values (s.ano, p_id, eu);
end $$;
notify pgrst, 'reload schema';
