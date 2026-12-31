-- Amigo Oculto: o painel sabe se o webhook existe, e o bot não liga sem ele. Pode rodar de novo.
create or replace function ao_bot.tem_webhook() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'ao_discord_webhook' and decrypted_secret like 'https://%discord%.com/api/webhooks/%')
$$;
revoke all on function ao_bot.tem_webhook() from public, anon, authenticated;

create or replace function public.ao_bot_estado(p_ano int) returns jsonb
language sql stable security definer set search_path = public, ao_bot as $$
  select case when public.eh_admin() then jsonb_build_object(
    'ligado', coalesce((select ligado from ao_bot.ajustes where id = 1), false),
    'webhook', ao_bot.tem_webhook(),
    'agenda', (select coalesce(bool_and(active), false) from cron.job where jobname in ('ao-verificar', 'ao-diario')),
    'anunciada', ao_bot.anunciada(p_ano),
    'resultado', ao_bot.resultado_postado(p_ano)) end;
$$;

create or replace function public.ao_ligar_bot(p_ligado boolean) returns void
language plpgsql security definer set search_path = public, ao_bot as $$
begin
  if not public.eh_admin() then raise exception 'Só o admin.'; end if;
  if p_ligado and not ao_bot.tem_webhook() then raise exception 'O bot ainda não tem o webhook do Discord.'; end if;
  update ao_bot.ajustes set ligado = p_ligado where id = 1;
end $$;
notify pgrst, 'reload schema';
select 'pronto' as resultado, ao_bot.tem_webhook() as webhook;
