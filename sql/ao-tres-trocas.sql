-- Amigo Oculto: até 3 trocas de jogo por pessoa em cada edição (depois da revelação). Pode rodar de novo.
do $m$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ao_pares' and column_name = 'jogos_antigos') then
    alter table public.ao_pares add column jogos_antigos text[] not null default '{}'; -- cada troca aprovada guarda aqui o jogo que saiu
    update public.ao_pares set jogos_antigos = array[jogo_antigo] where jogo_antigo is not null;
  end if;
end $m$;

create or replace function public.ao_pedir_troca(p_ano int, p_motivo text, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); n int;
begin
  if eu is null then raise exception 'Entre com o Discord primeiro.'; end if;
  if not ao_visivel(p_ano) then raise exception 'A troca só abre depois da revelação.'; end if;
  if ao_edicao_passada(p_ano) then raise exception 'O prazo desta edição já acabou.'; end if;
  if p_motivo is null or p_motivo not in ('zerado', 'nao_roda', 'outro') then raise exception 'Motivo inválido.'; end if;
  if char_length(coalesce(p_texto, '')) > 300 then raise exception 'Texto grande demais.'; end if;
  if p_motivo = 'outro' and ao_limpo(p_texto) is null then raise exception 'Conte o motivo da troca.'; end if;
  if exists (select 1 from ao_pares where ano = p_ano and tirou = eu and cardinality(jogos_antigos) >= 3) then
    raise exception 'Você já usou as 3 trocas desta edição.';
  end if;
  update ao_pares set troca_status = 'pedida', troca_motivo = p_motivo, troca_texto = coalesce(ao_limpo(p_texto), ''), troca_pedida_em = now()
   where ano = p_ano and tirou = eu and jogo is not null and (troca_status is null or troca_status = 'aprovada');
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Não dá para pedir troca (já pediu, foi recusada ou não tem jogo).'; end if;
  update ao_edicoes set versao = versao + 1 where ano = p_ano;
end $$;

create or replace function public.ao_decidir_troca(p_ano int, p_tirou uuid, p_aprovar boolean) returns void
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not eh_admin() then raise exception 'Só o admin.'; end if;
  if ao_fase(p_ano) is distinct from 'encerrado' then raise exception 'Só depois da revelação.'; end if;
  if p_aprovar then
    update ao_pares set troca_status = 'aprovada', troca_ate = now() + interval '7 days', jogos_antigos = jogos_antigos || jogo,
           jogo_antigo = jogo, capa_antiga = capa, capa_antiga_pasta = capa_pasta,
           jogo = null, capa = null, capa_pasta = 'ao-capas', nota = '', prints = '{}',
           escolhido_em = null, status = 'nao_comecou', status_em = now()
     where ano = p_ano and tirou = p_tirou and troca_status = 'pedida';
  else
    update ao_pares set troca_status = 'recusada' where ano = p_ano and tirou = p_tirou and troca_status = 'pedida';
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Esse pedido de troca não existe mais.'; end if;
  update ao_edicoes set versao = versao + 1 where ano = p_ano;
end $$;

-- capa pública de cada jogo: "<id>", e depois das trocas "<id>-2", "-3" e "-4"
create or replace function public.ao_pode_publicar(nome text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_ano int := ao_ano_do_arquivo(nome);
begin
  return eh_admin() and v_ano is not null and ao_bot.edicao_revelada(v_ano)
     and nome ~ ('^' || v_ano || '/(capas/[0-9a-f-]{36}(-[234])?\.(webp|jpg)|relatorio-[a-z0-9-]{8,64}\.png)$');
end $$;
create or replace function ao_bot.capa_publica(p_ano int, p_tirou uuid) returns text
language sql stable security definer set search_path = public as $$
  select ao_bot.link_publico(name) from storage.objects
   where bucket_id = 'ao-publico' and name ~ ('^' || p_ano || '/capas/' || p_tirou || '(-[234])?\.')
   order by coalesce(substring(name from '-([234])\.[a-z]+$')::int, 1) desc limit 1
$$;
notify pgrst, 'reload schema';
