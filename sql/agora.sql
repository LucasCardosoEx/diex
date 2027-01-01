-- Início: "Rolando agora no DiEx". Uma consulta só, com números gerais e a parte de quem está logado.
-- Não diz quem votou em quê nem quem tirou quem. Só acrescenta. Pode rodar de novo.
create or replace function public.dx_agora() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare eu uuid := auth.uid(); pes uuid; r jsonb := '[]'; e record; f text;
begin
  select id into pes from dx_pessoas where user_id = eu;

  for e in select * from rz_edicoes where not fechada order by ano desc limit 1 loop
    r := r || jsonb_build_object('k', 'rezz', 'ano', e.ano, 'fase', case rz_fase(e.ano) when 'indicados' then 'votacao' else rz_fase(e.ano) end, 'ate', e.votacao_ate,
      'gente', (select count(distinct v.pessoa) from rz_votos v join rz_categorias c on c.ano = v.ano and c.id = v.categoria and c.modo = 'bolao' where v.ano = e.ano),
      'total', (select count(*) from rz_categorias c where c.ano = e.ano and (c.modo <> 'bolao' or exists (select 1 from rz_indicados i where i.ano = c.ano and i.categoria = c.id))),
      'meus', (select count(*) from (select categoria from rz_votos where ano = e.ano and pessoa = pes union select categoria from rz_escolhas where ano = e.ano and pessoa = pes) x));
  end loop;

  for e in select * from aw_edicoes where not fechada order by ano desc limit 1 loop
    r := r || jsonb_build_object('k', 'awards', 'ano', e.ano, 'fase', aw_fase(e.ano), 'ate', e.votacao_ate,
      'gente', (select count(distinct pessoa) from aw_votos where ano = e.ano),
      'total', (select count(*) from aw_categorias where ano = e.ano),
      'meus', (select count(*) from aw_votos where ano = e.ano and pessoa = pes));
  end loop;

  -- a edição em andamento e, se ainda estiver no prazo, o desafio da anterior
  for e in select * from ao_edicoes where fase <> 'encerrado' or prazo >= (now() at time zone 'America/Sao_Paulo')::date order by ano desc limit 2 loop
    f := case when e.fase <> 'encerrado' then e.fase when e.liberada then 'desafio' else 'call' end;
    r := r || (jsonb_build_object('k', 'amigo', 'ano', e.ano, 'fase', f, 'prazo', e.prazo, 'atual', e.ano = (select max(ano) from ao_edicoes),
      'ate', case f when 'inscricao' then e.inscricao_ate when 'sorteado' then e.escolha_ate end,
      'gente', (select count(*) from ao_participantes where ano = e.ano),
      'participo', exists (select 1 from ao_participantes where ano = e.ano and user_id = eu),
      'escolhi', exists (select 1 from ao_pares where ano = e.ano and quem = eu and jogo is not null))
      || case when f <> 'desafio' then '{}'::jsonb else jsonb_build_object(
        'status', (select jsonb_object_agg(status, n) from (select status, count(*) n from ao_pares where ano = e.ano and jogo is not null group by 1) s),
        'jogo', (select jogo from ao_pares where ano = e.ano and tirou = eu),
        'meu', (select status from ao_pares where ano = e.ano and tirou = eu)) end);
  end loop;

  -- a prova fica sempre aberta: só lembra quem ainda não fez
  if eu is not null and exists (select 1 from qz_config where aberto) and not exists (select 1 from qz_tentativas where user_id = eu) then
    r := r || jsonb_build_object('k', 'provex', 'fase', 'aberto');
  end if;
  return r;
end $$;
revoke all on function public.dx_agora() from public;
grant execute on function public.dx_agora() to anon, authenticated;
notify pgrst, 'reload schema';
