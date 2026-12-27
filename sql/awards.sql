-- DiEx Awards: edições, indicados editáveis, votação, BinGEx e bot (desligado).
-- Só acrescenta. Pode rodar de novo.

alter table public.aw_edicoes add column if not exists indicados_ate  timestamptz;
alter table public.aw_edicoes add column if not exists votacao_ate    timestamptz;
alter table public.aw_edicoes add column if not exists votacao_aberta boolean not null default true;

create table if not exists public.aw_categorias (
  ano int not null references public.aw_edicoes(ano) on delete cascade,
  id  text not null check (id ~ '^[a-z0-9-]{2,40}$'),
  nome      text not null check (char_length(nome) between 1 and 60),
  descricao text not null default '' check (char_length(descricao) <= 300),
  ordem     int not null default 0,
  primary key (ano, id)
);
-- ficha do indicado: a mesma em todas as categorias e edições
create table if not exists public.aw_fichas (
  id     text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  titulo text not null check (char_length(titulo) between 1 and 90),
  sub    text not null default '' check (char_length(sub) <= 90),
  imagem text not null default '' check (char_length(imagem) <= 200)
);
create table if not exists public.aw_bingo (
  id        bigint generated always as identity primary key,
  ano       int not null references public.aw_edicoes(ano) on delete cascade,
  texto     text not null check (char_length(texto) between 2 and 60),
  autor     uuid references public.dx_pessoas(id) on delete set null,
  status    text not null default 'pendente' check (status in ('pendente','aprovada','recusada')),
  posicao   int check (posicao between 0 and 24),
  marcada   boolean not null default false,
  oculta    boolean not null default false,
  contador  int not null default 0 check (contador between 0 and 999),
  criado_em timestamptz not null default now(),
  unique (ano, posicao),
  check ((status = 'aprovada') = (posicao is not null))
);

-- indicados -> votacao -> encerrada -> fechada
create or replace function public.aw_fase(p_ano int) returns text
language sql stable security definer set search_path = public as $$
  select case
    when fechada then 'fechada'
    when indicados_ate is null or now() < indicados_ate then 'indicados'
    when votacao_aberta and (votacao_ate is null or now() < votacao_ate) then 'votacao'
    else 'encerrada' end
  from aw_edicoes where ano = p_ano;
$$;
create or replace function public.aw_exige(p_ano int, p_fases text[]) returns void
language plpgsql stable security definer set search_path = public as $$
declare f text := aw_fase(p_ano);
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  if f is null then raise exception 'Essa edição não existe.'; end if;
  if not f = any (p_fases) then
    raise exception '%', case f
      when 'fechada'   then 'A edição ' || p_ano || ' está fechada e não muda mais.'
      when 'indicados' then 'Feche os indicados primeiro.'
      when 'votacao'   then 'Não dá para fazer isso com a votação aberta.'
      else 'A votação já encerrou.' end;
  end if;
end $$;
create or replace function public.aw_eu() returns uuid
language sql stable security definer set search_path = public as $$
  select id from dx_pessoas where user_id = auth.uid();
$$;

drop trigger if exists aw_trava on public.aw_categorias;
drop trigger if exists aw_trava on public.aw_bingo;
create trigger aw_trava before insert or update or delete on public.aw_categorias for each row execute function public.aw_trava();
create trigger aw_trava before insert or update or delete on public.aw_bingo      for each row execute function public.aw_trava();

-- ---------- leitura ----------
alter table public.aw_categorias enable row level security;
alter table public.aw_fichas     enable row level security;
alter table public.aw_bingo      enable row level security;
revoke all on public.aw_categorias, public.aw_fichas, public.aw_bingo from public, anon, authenticated;
grant select on public.aw_categorias, public.aw_fichas, public.aw_bingo to anon, authenticated;
drop policy if exists "categorias visiveis" on public.aw_categorias;
drop policy if exists "fichas visiveis"     on public.aw_fichas;
drop policy if exists "bingo visivel"       on public.aw_bingo;
drop policy if exists "vencedores visiveis" on public.aw_vencedores;
create policy "categorias visiveis" on public.aw_categorias for select using (true);
create policy "fichas visiveis"     on public.aw_fichas     for select using (true);
create policy "bingo visivel"       on public.aw_bingo      for select using (not oculta or public.eh_admin());
-- vencedor só aparece para todos depois que a votação encerra
create policy "vencedores visiveis" on public.aw_vencedores for select
  using (public.aw_fase(ano) in ('encerrada','fechada') or public.eh_admin());

-- quem não é admin sabe só que existe algo oculto naquela casa, nunca o texto
create or replace function public.aw_bingo_ocultas(p_ano int) returns table (id bigint, posicao int)
language sql stable security definer set search_path = public as $$
  select b.id, b.posicao from aw_bingo b where b.ano = p_ano and b.oculta and b.status = 'aprovada';
$$;

-- ---------- quem participa ----------
create or replace function public.aw_votar(p_ano int, p_categoria text, p_indicado text) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := aw_eu();
begin
  if eu is null then raise exception 'Entre com o Discord para votar.'; end if;
  if aw_fase(p_ano) is distinct from 'votacao' then raise exception 'A votação não está aberta.'; end if;
  if p_indicado is null then
    delete from aw_votos where ano = p_ano and pessoa = eu and categoria = p_categoria;
    return;
  end if;
  if not exists (select 1 from aw_indicados where ano = p_ano and categoria = p_categoria and indicado = p_indicado) then
    raise exception 'Esse indicado não está nesta categoria.';
  end if;
  insert into aw_votos (ano, pessoa, categoria, indicado, votado_em) values (p_ano, eu, p_categoria, p_indicado, now())
  on conflict (ano, pessoa, categoria) do update set indicado = excluded.indicado, votado_em = now();
end $$;

create or replace function public.aw_bingo_sugerir(p_ano int, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := aw_eu(); t text := left(regexp_replace(btrim(coalesce(p_texto, '')), '\s+', ' ', 'g'), 60);
begin
  if eu is null then raise exception 'Entre com o Discord para sugerir.'; end if;
  if aw_fase(p_ano) is null or aw_fase(p_ano) not in ('indicados','votacao') then raise exception 'As sugestões estão fechadas.'; end if;
  if char_length(t) < 2 then raise exception 'Escreva um pouco mais.'; end if;
  if (select count(*) from aw_bingo where ano = p_ano and autor = eu and status = 'pendente') >= 10 then
    raise exception 'Você já tem 10 sugestões esperando o admin.';
  end if;
  insert into aw_bingo (ano, texto, autor) values (p_ano, t, eu);
end $$;

-- ---------- admin: edição ----------
create or replace function public.aw_abrir_edicao(p_ano int, p_nome text, p_indicados_ate timestamptz, p_votacao_ate timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare base int;
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  if exists (select 1 from aw_edicoes where ano = p_ano) then raise exception 'A edição % já existe.', p_ano; end if;
  if exists (select 1 from aw_edicoes where not fechada) then raise exception 'Feche a edição atual antes de abrir outra.'; end if;
  if p_indicados_ate is not null and p_votacao_ate <= p_indicados_ate then raise exception 'A votação precisa terminar depois do fechamento dos indicados.'; end if;
  select max(ano) into base from aw_edicoes;
  insert into aw_edicoes (ano, nome, indicados_ate, votacao_ate)
  values (p_ano, coalesce(nullif(btrim(p_nome), ''), 'DiEx Awards ' || p_ano), p_indicados_ate, p_votacao_ate);
  insert into aw_categorias select p_ano, id, nome, descricao, ordem from aw_categorias where ano = base;
  insert into aw_indicados (ano, categoria, indicado) select p_ano, categoria, indicado from aw_indicados where ano = base;
end $$;

create or replace function public.aw_salvar_datas(p_ano int, p_indicados_ate timestamptz, p_votacao_ate timestamptz, p_aberta boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform aw_exige(p_ano, array['indicados','votacao','encerrada']);
  if (p_indicados_ate is null or p_indicados_ate > now()) and exists (select 1 from aw_votos where ano = p_ano) then
    raise exception 'Já tem voto nesta edição: os indicados não podem ser reabertos.';
  end if;
  if p_indicados_ate is not null and p_votacao_ate <= p_indicados_ate then raise exception 'A votação precisa terminar depois do fechamento dos indicados.'; end if;
  update aw_edicoes set indicados_ate = p_indicados_ate, votacao_ate = p_votacao_ate, votacao_aberta = coalesce(p_aberta, true) where ano = p_ano;
end $$;

-- fecha de vez: vira histórico e entrega os feitos
create or replace function public.aw_fechar_edicao(p_ano int) returns int
language plpgsql security definer set search_path = public as $$
declare faltam int;
begin
  perform aw_exige(p_ano, array['encerrada']);
  select count(*) into faltam from aw_categorias c where c.ano = p_ano
    and not exists (select 1 from aw_vencedores v where v.ano = p_ano and v.categoria = c.id);
  if faltam > 0 then raise exception 'Faltam % vencedores.', faltam; end if;
  update aw_edicoes set fechada = true where ano = p_ano;
  return dx_calcular();
end $$;

-- só para edição sem voto de outra pessoa (aberta por engano ou teste)
create or replace function public.aw_apagar_edicao(p_ano int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform aw_exige(p_ano, array['indicados','votacao','encerrada']);
  if exists (select 1 from aw_votos where ano = p_ano and pessoa is distinct from aw_eu()) then
    raise exception 'Outras pessoas já votaram nesta edição.';
  end if;
  delete from aw_votos where ano = p_ano;
  delete from aw_vencedores where ano = p_ano;
  delete from aw_indicados where ano = p_ano;
  delete from aw_edicoes where ano = p_ano;
end $$;

-- ---------- admin: indicados (só até fechar) ----------
create or replace function public.aw_salvar_categoria(p_ano int, p_id text, p_nome text, p_descricao text, p_ordem int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform aw_exige(p_ano, array['indicados']);
  insert into aw_categorias (ano, id, nome, descricao, ordem)
  values (p_ano, p_id, btrim(p_nome), btrim(coalesce(p_descricao, '')), coalesce(p_ordem, (select coalesce(max(ordem), 0) + 1 from aw_categorias where ano = p_ano)))
  on conflict (ano, id) do update set nome = excluded.nome, descricao = excluded.descricao, ordem = coalesce(p_ordem, aw_categorias.ordem);
end $$;
create or replace function public.aw_apagar_categoria(p_ano int, p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform aw_exige(p_ano, array['indicados']);
  delete from aw_indicados where ano = p_ano and categoria = p_id;
  delete from aw_categorias where ano = p_ano and id = p_id;
end $$;
create or replace function public.aw_por_indicado(p_ano int, p_categoria text, p_indicado text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform aw_exige(p_ano, array['indicados']);
  if not exists (select 1 from aw_categorias where ano = p_ano and id = p_categoria) then raise exception 'Essa categoria não existe.'; end if;
  if not exists (select 1 from aw_fichas where id = p_indicado) then raise exception 'Esse indicado não existe.'; end if;
  insert into aw_indicados values (p_ano, p_categoria, p_indicado) on conflict do nothing;
end $$;
create or replace function public.aw_tirar_indicado(p_ano int, p_categoria text, p_indicado text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform aw_exige(p_ano, array['indicados']);
  delete from aw_indicados where ano = p_ano and categoria = p_categoria and indicado = p_indicado;
end $$;
-- ficha usada em edição fechada não muda: é histórico
create or replace function public.aw_salvar_ficha(p_id text, p_titulo text, p_sub text, p_imagem text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  if exists (select 1 from aw_indicados i join aw_edicoes e on e.ano = i.ano and e.fechada where i.indicado = p_id) then
    raise exception 'Esse indicado faz parte de uma edição fechada. Crie um novo.';
  end if;
  insert into aw_fichas values (p_id, btrim(p_titulo), btrim(coalesce(p_sub, '')), coalesce(p_imagem, ''))
  on conflict (id) do update set titulo = excluded.titulo, sub = excluded.sub, imagem = excluded.imagem;
end $$;

-- ---------- admin: vencedores e BinGEx ----------
create or replace function public.aw_definir_vencedor(p_ano int, p_categoria text, p_indicado text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform aw_exige(p_ano, array['encerrada']);
  if p_indicado is null then
    delete from aw_vencedores where ano = p_ano and categoria = p_categoria;
  else
    insert into aw_vencedores values (p_ano, p_categoria, p_indicado)
    on conflict (ano, categoria) do update set indicado = excluded.indicado;
  end if;
end $$;
create or replace function public.aw_bingo_mudar(p_id bigint, p_status text, p_posicao int, p_marcada boolean, p_oculta boolean, p_contador int) returns void
language plpgsql security definer set search_path = public as $$
declare a int;
begin
  select ano into a from aw_bingo where id = p_id;
  perform aw_exige(a, array['indicados','votacao','encerrada']);
  if p_status = 'aprovada' and exists (select 1 from aw_bingo where ano = a and posicao = p_posicao and id <> p_id) then
    raise exception 'Essa casa já está ocupada.';
  end if;
  update aw_bingo set status = p_status, posicao = case when p_status = 'aprovada' then p_posicao end,
    marcada = p_marcada and p_status = 'aprovada', oculta = p_oculta, contador = p_contador
  where id = p_id;
end $$;
create or replace function public.aw_bingo_apagar(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform aw_exige((select ano from aw_bingo where id = p_id), array['indicados','votacao','encerrada']);
  delete from aw_bingo where id = p_id;
end $$;

-- ---------- bot: pronto, desligado e sem webhook ----------
-- Só envia com o interruptor ligado E o segredo "aw_discord_webhook" salvo no Vault.
create schema if not exists aw_bot;
revoke all on schema aw_bot from public, anon, authenticated;
create table if not exists aw_bot.ajustes (
  id int primary key default 1 check (id = 1),
  ligado boolean not null default false,
  site text not null default ''
);
alter table aw_bot.ajustes enable row level security;
insert into aw_bot.ajustes (id) values (1) on conflict do nothing;

create or replace function aw_bot.webhook() returns text
language plpgsql stable security definer set search_path = public as $$
declare u text;
begin
  select decrypted_secret into u from vault.decrypted_secrets where name = 'aw_discord_webhook';
  return u;
end $$;
create or replace function aw_bot.enviar(p_titulo text, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare a aw_bot.ajustes; u text;
begin
  select * into a from aw_bot.ajustes where id = 1;
  if not coalesce(a.ligado, false) then return; end if;
  u := aw_bot.webhook();
  if u is null then return; end if;
  perform net.http_post(url := u, body := jsonb_build_object(
    'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb),
    'embeds', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'title', p_titulo, 'description', p_texto, 'color', 16743987, 'url', nullif(a.site, ''))))));
exception when others then
  raise warning 'aw_bot: %', sqlerrm; -- o aviso nunca pode atrapalhar o site
end $$;
create or replace function aw_bot.ao_mudar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'aw_vencedores' then
    if tg_op = 'UPDATE' and new.indicado = old.indicado then return null; end if;
    perform aw_bot.enviar(
      coalesce((select nome from aw_categorias where ano = new.ano and id = new.categoria), new.categoria),
      '🏆 ' || coalesce((select titulo from aw_fichas where id = new.indicado), new.indicado));
  elsif tg_table_name = 'aw_bingo' then
    if new.marcada and not old.marcada and not new.oculta then perform aw_bot.enviar('BinGEx', '✅ ' || new.texto); end if;
  elsif tg_op = 'INSERT' then
    perform aw_bot.enviar(new.nome, 'Nova edição aberta.');
  end if;
  return null;
end $$;
drop trigger if exists aw_avisa on public.aw_vencedores;
drop trigger if exists aw_avisa on public.aw_bingo;
drop trigger if exists aw_avisa on public.aw_edicoes;
create trigger aw_avisa after insert or update on public.aw_vencedores for each row execute function aw_bot.ao_mudar();
create trigger aw_avisa after update           on public.aw_bingo      for each row execute function aw_bot.ao_mudar();
create trigger aw_avisa after insert           on public.aw_edicoes    for each row execute function aw_bot.ao_mudar();

create or replace function public.aw_bot_estado() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  return jsonb_build_object('ligado', (select ligado from aw_bot.ajustes where id = 1), 'webhook', aw_bot.webhook() is not null);
end $$;
create or replace function public.aw_ligar_bot(p_ligado boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  if p_ligado and aw_bot.webhook() is null then raise exception 'O bot ainda não tem o webhook do Discord.'; end if;
  update aw_bot.ajustes set ligado = p_ligado where id = 1;
end $$;

-- ---------- imagens de indicados novos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aw-imagens', 'aw-imagens', true, 1048576, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;
drop policy if exists "aw admin envia imagem" on storage.objects;
create policy "aw admin envia imagem" on storage.objects for insert to authenticated
  with check (bucket_id = 'aw-imagens' and public.eh_admin());

-- ---------- permissões ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure::text a, p.proname n from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname like 'aw\_%' loop
    execute 'revoke all on function ' || f.a || ' from public, anon, authenticated';
    if f.n not in ('aw_trava','aw_exige','aw_eu') then execute 'grant execute on function ' || f.a || ' to authenticated'; end if;
  end loop;
end $$;
grant execute on function public.aw_fase(int), public.aw_bingo_ocultas(int) to anon;
revoke all on all functions in schema aw_bot from public, anon, authenticated;

-- ---------- tempo real ----------
do $$ declare t text; begin
  foreach t in array array['aw_edicoes','aw_votos','aw_vencedores','aw_bingo'] loop
    begin execute 'alter publication supabase_realtime add table public.' || t;
    exception when duplicate_object then null; end;
  end loop;
end $$;
notify pgrst, 'reload schema';
