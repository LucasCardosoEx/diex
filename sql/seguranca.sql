-- Ajustes de segurança (31/12/2026). Pode rodar de novo.
-- 1) Rezz: o endereço da capa não leva mais o código de quem enviou (o voto de filme e ator é secreto)
create or replace function public.rz_pode_enviar() returns boolean
language sql stable security definer set search_path = public as $$
  select rz_eu() is not null and exists (select 1 from rz_edicoes where rz_fase(ano) = 'indicados')
    and (select count(*) from storage.objects where bucket_id = 'rz-imagens' and owner_id = auth.uid()::text) < 60;
$$;
drop policy if exists "rz membro envia capa" on storage.objects;
create policy "rz membro envia capa" on storage.objects for insert to authenticated
  with check (bucket_id = 'rz-imagens' and name ~ '^up/s/[0-9a-f-]{36}-[0-9]{10,16}\.(webp|jpg|png)$' and public.rz_pode_enviar());

create or replace function public.rz_sug_imagem(p_id bigint, p_imagem text) returns void
language plpgsql security definer set search_path = public as $$
declare s rz_sugestoes; org boolean := rz_organiza(); dentro boolean;
begin
  select * into s from rz_sugestoes where id = p_id;
  if s.id is null then raise exception 'Essa sugestão não existe mais.'; end if;
  if rz_fase(s.ano) is distinct from 'indicados' and not (org and rz_fase(s.ano) = 'encerrada') then raise exception 'As sugestões já encerraram.'; end if;
  dentro := exists (select 1 from rz_indicados where ano = s.ano and categoria = s.categoria and indicado = 'x-' || s.chave);
  if not org and (s.autor is distinct from rz_eu() or dentro) then raise exception 'Só quem sugeriu ou quem organiza troca a capa.'; end if;
  -- só vale imagem sem dono no endereço, e enviada por quem está pedindo
  if p_imagem !~ '^up/s/[0-9a-f-]{36}-[0-9]{10,16}\.(webp|jpg|png)$'
     or not exists (select 1 from storage.objects where bucket_id = 'rz-imagens' and name = p_imagem and owner_id = auth.uid()::text) then
    raise exception 'Imagem inválida. Recarregue a página e tente de novo.';
  end if;
  update rz_sugestoes set imagem = p_imagem where id = p_id;
  if dentro then update rz_fichas set imagem = p_imagem where id = 'x-' || s.chave; end if;
end $$;

create or replace function public.rz_trocar_caminho(p_velho text, p_novo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not rz_organiza() then raise exception 'Só quem organiza pode fazer isso.'; end if;
  if p_velho !~ '^up/sug/' or p_novo !~ '^up/s/[0-9a-f-]{36}-[0-9]{10,16}\.(webp|jpg|png)$'
     or not exists (select 1 from storage.objects where bucket_id = 'rz-imagens' and name = p_novo) then raise exception 'Imagem inválida.'; end if;
  update rz_sugestoes set imagem = p_novo where imagem = p_velho;
  update rz_fichas set imagem = p_novo where imagem = p_velho;
end $$;
revoke all on function public.rz_trocar_caminho(text, text), public.rz_sug_imagem(bigint, text), public.rz_pode_enviar() from public, anon, authenticated;
grant execute on function public.rz_trocar_caminho(text, text), public.rz_sug_imagem(bigint, text), public.rz_pode_enviar() to authenticated;

-- 2) nome e foto vêm do que o Discord confirmou, e não do cadastro que a própria pessoa consegue editar
create or replace function public.preencher_perfil_do_discord() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb; foto text;
begin
  select identity_data into m from auth.identities where user_id = new.id and provider = 'discord' limit 1;
  m := coalesce(m, '{}'::jsonb);
  new.nick := left(coalesce(nullif(trim(m->'custom_claims'->>'global_name'), ''), nullif(trim(m->>'full_name'), ''),
    nullif(trim(m->>'name'), ''), nullif(trim(m->>'user_name'), ''), 'Sem nome'), 40);
  foto := nullif(trim(m->>'avatar_url'), '');
  new.avatar := case when foto like 'https://cdn.discordapp.com/%' then foto end;
  new.atualizado_em := now();
  return new;
end $$;

-- 3) ninguém além do admin lista os arquivos públicos do Amigo Oculto (abrir pelo link continua igual)
drop policy if exists "ao publico ve" on storage.objects;
create policy "ao publico ve" on storage.objects for select to authenticated using (bucket_id = 'ao-publico' and public.eh_admin());

-- 4) funções internas com caminho fixo
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'qz_bot' and p.proname in ('num', 'sorteia') and p.proconfig is null loop
    execute format('alter function %s set search_path = pg_catalog, public', f);
  end loop;
end $$;
notify pgrst, 'reload schema';
