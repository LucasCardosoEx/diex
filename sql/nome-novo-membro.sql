-- A foto do login atual vale mais que a cópia dos sites antigos, que só muda quando a pessoa entra neles.
-- Quem entra pela primeira vez direto no site novo não tem perfil nos antigos:
-- o nome e a foto vêm da própria conta do Discord (identidade, que a pessoa não edita pelo site).
create or replace function public.dx_entrar() returns jsonb
language plpgsql security definer set search_path = public as $$
declare i record; p record; r dx_pessoas; n text; a text;
begin
  select provider_id d, identity_data x into i from auth.identities where user_id = auth.uid() and provider = 'discord';
  if i.d is null then raise exception 'Entre com o Discord.'; end if;
  select nick, avatar into p from perfis where id = auth.uid();
  n := coalesce(p.nick, left(coalesce(nullif(btrim(i.x->'custom_claims'->>'global_name'), ''), nullif(btrim(i.x->>'full_name'), ''), nullif(btrim(i.x->>'name'), '')), 32));
  a := coalesce(case when i.x->>'avatar_url' like 'https://cdn.discordapp.com/%' then i.x->>'avatar_url' end, p.avatar);
  insert into dx_pessoas (discord_id, user_id, slug, nick, avatar)
  values (i.d, auth.uid(), dx_slug(coalesce(n, 'membro')), coalesce(n, 'Sem nome'), a)
  on conflict (discord_id) do update set
    user_id = excluded.user_id,
    slug    = case when dx_pessoas.nick = 'Sem nome' and n is not null then dx_slug(n) else dx_pessoas.slug end,
    nick    = coalesce(p.nick, case when dx_pessoas.nick = 'Sem nome' then n end, dx_pessoas.nick),
    avatar  = coalesce(a, dx_pessoas.avatar)
  returning * into r;
  return jsonb_build_object('id', r.id, 'slug', r.slug, 'nick', r.nick, 'avatar', r.avatar,
    'visivel', r.visivel, 'admin', eh_admin());
end $$;
