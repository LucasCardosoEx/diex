-- Ao vivo: canais cadastrados no bot de lives, para mostrar quem está offline (01/01/2027). Pode rodar de novo.
-- Só para quem está logado. Sai da lista quem está em live agora e quem desligou "mostrar atividade".
create or replace function public.dx_atividade() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare m dx_pessoas; r jsonb;
begin
  r := jsonb_build_object('servidor', coalesce((
    select jsonb_agg(jsonb_build_object('nome', x->>'nome', 'texto', left(coalesce(x->>'texto', ''), 160), 'inicio', x->>'inicio', 'link', x->>'link', 'ativo', x->'ativo') order by x->>'inicio')
    from dx_bot_lista('steam', 'servidor', '2 days') x), '[]'));
  select * into m from dx_pessoas where user_id = auth.uid();
  if m.id is null then return r; end if;
  return r || jsonb_build_object(
    'mostrar', m.atividade,
    'jogando', coalesce((
      select jsonb_agg(jsonb_build_object('pessoa', p.id, 'jogo', x->>'jogo', 'capa', x->>'capa', 'link', x->>'link', 'desde', x->'desde') order by (x->>'desde')::bigint)
      from dx_bot_lista('steam', 'jogando', '25 minutes') x join dx_pessoas p on p.discord_id = x->>'discord'
      where p.visivel and p.atividade), '[]'),
    'lives', coalesce((
      select jsonb_agg((x - 'conta') || jsonb_build_object('pessoa', dono) order by x->>'inicio')
      from (select x, dx_bot_dono('lives', x->>'conta', x->>'nome') dono from dx_bot_lista('lives', 'lives', '25 minutes') x) l
      where dono is null or dx_bot_aparece(dono)), '[]'),
    'canais', coalesce((
      with no_ar as (select x->>'conta' conta, dx_bot_dono('lives', x->>'conta', x->>'nome') dono from dx_bot_lista('lives', 'lives', '25 minutes') x),
      c as (select x->>'conta' conta, btrim(x->>'nome') nome, dx_bot_dono('lives', x->>'conta', x->>'nome') dono from dx_bot_lista('lives', 'canais', '3 days') x)
      select jsonb_agg(jsonb_build_object('nome', c.nome, 'pessoa', c.dono, 'url',
        case when c.conta like 'tw:%' then 'https://www.twitch.tv/' || substr(c.conta, 4) else 'https://www.youtube.com/channel/' || substr(c.conta, 4) end) order by c.conta)
      from c where c.conta ~ '^(tw|yt):[A-Za-z0-9_-]+$' and (c.dono is null or dx_bot_aparece(c.dono))
        and not exists (select 1 from no_ar n where n.conta = c.conta or n.dono = c.dono)), '[]'));
end $$;
