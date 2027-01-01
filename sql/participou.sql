-- Perfil: de quais eventos a pessoa participou. Só usa o que já é público no site. Pode rodar de novo.
create or replace function public.dx_participou(p_pessoa uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p dx_pessoas; r jsonb;
begin
  select * into p from dx_pessoas where id = p_pessoa and (visivel or user_id = auth.uid() or eh_admin());
  if p.id is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('e', x.e, 'ano', x.ano, 'd', x.d) order by x.ano desc), '[]') into r from (
    -- Amigo Oculto: o jogo só aparece depois da revelação liberada
    select 'amigo' e, a.ano, case when e.fase <> 'encerrado' then jsonb_build_object('andamento', true)
        when e.liberada then (select jsonb_build_object('jogo', q.jogo, 'status', q.status) from ao_pares q where q.ano = a.ano and q.tirou = a.user_id) end d
      from ao_participantes a join ao_edicoes e on e.ano = a.ano where a.user_id = p.user_id
    union all
    select 'amigo', h.ano, jsonb_build_object('jogo', h.jogo, 'status', h.status)
      from ao_historico h join auth.identities i on i.provider = 'discord' and i.identity_data->>'full_name' = h.usuario
      where h.usuario <> '' and i.provider_id = p.discord_id
    union all
    select 'awards', v.ano, jsonb_build_object('votos', count(*), 'total', (select count(*) from aw_categorias c where c.ano = v.ano),
        'acertos', case when bool_or(e.fechada) then count(w.indicado) end)
      from aw_votos v join aw_edicoes e on e.ano = v.ano
      left join aw_vencedores w on w.ano = v.ano and w.categoria = v.categoria and w.indicado = v.indicado
      where v.pessoa = p.id group by v.ano
    union all
    -- Rezz: só os votos dos jogos, que são abertos; filme e ator são secretos
    select 'rezz', v.ano, jsonb_build_object('votos', count(*), 'total', (select count(*) from rz_categorias c where c.ano = v.ano and c.modo = 'bolao'))
      from rz_votos v join rz_categorias c on c.ano = v.ano and c.id = v.categoria and c.modo = 'bolao'
      where v.pessoa = p.id group by v.ano
    union all
    select 'provex', extract(year from t.enviado_em at time zone 'America/Sao_Paulo')::int, '{}'::jsonb
      from qz_tentativas t where t.user_id = p.user_id and t.status = 'aprovado'
  ) x;
  return jsonb_build_object('itens', r, 'desde', (select created_at from auth.users where id = p.user_id));
end $$;
revoke all on function public.dx_participou(uuid) from public;
grant execute on function public.dx_participou(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
