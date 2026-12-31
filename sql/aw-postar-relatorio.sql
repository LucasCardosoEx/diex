-- DiEx Awards: postar os relatórios em imagem no Discord (só admin, com o bot ligado).
-- Só acrescenta. Pode rodar de novo. O link do webhook fica no Vault, nunca aqui.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aw-relatorios', 'aw-relatorios', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

do $p$ begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'aw admin envia relatorio') then
    create policy "aw admin envia relatorio" on storage.objects for insert to authenticated
      with check (bucket_id = 'aw-relatorios' and public.eh_admin()
        and name ~ '^[0-9]{4}/(resultados|acertos|bingex|votos)-[0-9a-f-]{36}\.jpg$');
  end if;
end $p$;

create or replace function public.aw_postar_relatorio(p_ano int, p_tipo text, p_caminho text, p_pessoa uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare a aw_bot.ajustes; u text; quem text; titulo text;
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  if not exists (select 1 from aw_edicoes where ano = p_ano) then raise exception 'Essa edição não existe.'; end if;
  select * into a from aw_bot.ajustes where id = 1;
  u := aw_bot.webhook();
  if u is null then raise exception 'O bot ainda não tem o webhook do Discord.'; end if;
  if not coalesce(a.ligado, false) then raise exception 'O bot do Discord está desligado. Ligue no admin para postar.'; end if;
  if p_tipo = 'votos' then
    select nick into quem from dx_pessoas where id = p_pessoa;
    if quem is null then raise exception 'Não achei essa pessoa.'; end if;
  end if;
  titulo := case p_tipo
    when 'resultados' then '🏆 Resultados do TGA ' || p_ano
    when 'acertos' then '🔮 Quem mais acertou ' || p_ano
    when 'bingex' then '🎱 BingEx ' || p_ano
    when 'votos' then '🗳️ Votos de ' || quem || ' ' || p_ano end;
  if titulo is null then raise exception 'Relatório desconhecido.'; end if;
  if p_caminho !~ ('^' || p_ano || '/' || p_tipo || '-[0-9a-f-]{36}\.jpg$')
     or not exists (select 1 from storage.objects where bucket_id = 'aw-relatorios' and name = p_caminho) then
    raise exception 'A imagem do relatório não chegou. Tente de novo.';
  end if;
  perform net.http_post(url := u, body := jsonb_build_object(
    'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb),
    'embeds', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'title', titulo, 'color', 16743987, 'url', nullif(a.site, ''),
      'image', jsonb_build_object('url', 'https://rydvehgbtjnfbrxffamu.supabase.co/storage/v1/object/public/aw-relatorios/' || p_caminho))))));
end $$;
revoke execute on function public.aw_postar_relatorio(int, text, text, uuid) from public, anon;
grant execute on function public.aw_postar_relatorio(int, text, text, uuid) to authenticated;
notify pgrst, 'reload schema';
