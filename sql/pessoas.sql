-- Cria a página de quem já usou o Amigo Oculto ou o ProvEx e calcula os feitos.
-- Pode rodar de novo: só acrescenta quem falta.
do $$
declare r record;
begin
  for r in
    select i.provider_id, p.id, p.nick, p.avatar
    from public.perfis p join auth.identities i on i.user_id = p.id and i.provider = 'discord'
    order by p.nick
  loop
    insert into public.dx_pessoas (discord_id, user_id, slug, nick, avatar, visivel)
    values (r.provider_id, r.id, public.dx_slug(r.nick), r.nick, r.avatar, r.nick not like '%📱%')
    on conflict (discord_id) do nothing;
  end loop;
end $$;
select public.dx_calcular() as feitos_novos, (select count(*) from public.dx_pessoas where visivel) as membros;
