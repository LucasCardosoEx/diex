-- ProvEx: ligar e desligar o bot pelo painel. Pode rodar de novo.
create or replace function qz_bot.tem_webhook() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'qz_discord_webhook' and decrypted_secret like 'https://%discord%.com/api/webhooks/%')
$$;
revoke all on function qz_bot.tem_webhook() from public, anon, authenticated;
create or replace function public.qz_bot_estado() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when eh_admin() then jsonb_build_object('ligado', coalesce((select ligado from qz_bot.ajustes where id = 1), false), 'webhook', qz_bot.tem_webhook()) end
$$;
create or replace function public.qz_ligar_bot(p_ligado boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  if p_ligado and not qz_bot.tem_webhook() then raise exception 'O bot ainda não tem o webhook do Discord.'; end if;
  update qz_bot.ajustes set ligado = p_ligado where id = 1;
end $$;
-- com o bot desligado, o boletim avisa em vez de dizer que foi enviado
create or replace function public.qz_postar_notas() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  if not qz_bot.tem_webhook() then raise exception 'O bot ainda não tem o webhook do Discord.'; end if;
  if not (select ligado from qz_bot.ajustes where id = 1) then raise exception 'O bot do Discord está desligado. Ligue no painel para mandar.'; end if;
  select count(*) into n from qz_tentativas where status <> 'pendente';
  if n = 0 then raise exception 'Ninguém foi corrigido ainda.'; end if;
  perform qz_bot.enviar(qz_bot.boletim());
  return n;
end $$;
revoke all on function public.qz_bot_estado(), public.qz_ligar_bot(boolean), public.qz_postar_notas() from public, anon;
grant execute on function public.qz_bot_estado(), public.qz_ligar_bot(boolean), public.qz_postar_notas() to authenticated;
notify pgrst, 'reload schema';
