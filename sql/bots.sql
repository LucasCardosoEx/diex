-- Bots do servidor mandam dados para o site (jogando agora, lives, zerados, famílias, eventos).
-- Cada bot tem a própria senha; aqui só fica o resumo dela (sha256). Só acrescenta. Pode rodar de novo.
alter table public.dx_pessoas add column if not exists atividade boolean not null default true; -- aparece em "jogando agora", lives etc.

create table if not exists public.dx_bots (
  bot text primary key check (bot in ('steam', 'lives', 'planilha')),
  resumo text not null,
  criada_em timestamptz not null default now()
);
create table if not exists public.dx_bot_dados (
  bot text not null, tipo text not null, dados jsonb not null, em timestamptz not null default now(),
  primary key (bot, tipo)
);
-- de quem é cada canal ou planilha; pessoa vazia = não é de ninguém do site
create table if not exists public.dx_bot_contas (
  bot text not null, conta text not null check (char_length(conta) between 1 and 100),
  pessoa uuid references public.dx_pessoas(id) on delete cascade,
  primary key (bot, conta)
);
alter table public.dx_bots enable row level security;
alter table public.dx_bot_dados enable row level security;
alter table public.dx_bot_contas enable row level security;
revoke all on public.dx_bots, public.dx_bot_dados, public.dx_bot_contas from anon, authenticated;

-- ---------- entrada: chamada pelos bots ----------
create or replace function public.dx_bot_enviar(p_bot text, p_chave text, p_tipo text, p_dados jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from dx_bots where bot = p_bot and resumo = encode(sha256(convert_to(coalesce(p_chave, ''), 'utf8')), 'hex')) then
    raise exception 'Chave recusada.';
  end if;
  if (p_bot, p_tipo) not in (('steam', 'jogando'), ('steam', 'servidor'), ('steam', 'familias'), ('lives', 'lives'), ('lives', 'canais'), ('planilha', 'zerados')) then
    raise exception 'Tipo desconhecido.';
  end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'array' then raise exception 'Formato inválido.'; end if;
  if octet_length(p_dados::text) > 800000 then raise exception 'Dados grandes demais.'; end if;
  -- o bot vê o servidor inteiro no Discord; aqui só fica o jogo de quem está no site
  if p_tipo = 'jogando' then
    p_dados := coalesce((select jsonb_agg(x) from jsonb_array_elements(p_dados) x where x->>'discord' in (select discord_id from dx_pessoas where visivel and atividade)), '[]');
  end if;
  insert into dx_bot_dados (bot, tipo, dados, em) values (p_bot, p_tipo, p_dados, now())
  on conflict (bot, tipo) do update set dados = excluded.dados, em = now();
end $$;

-- ---------- apoio ----------
create or replace function public.dx_bot_lista(p_bot text, p_tipo text, p_validade interval) returns setof jsonb
language sql stable security definer set search_path = public as $$
  select x from dx_bot_dados d, jsonb_array_elements(d.dados) x
  where d.bot = p_bot and d.tipo = p_tipo and d.em > now() - p_validade
$$;
-- ligação feita pelo admin; sem ela, vale quem tem o mesmo nome no site
create or replace function public.dx_bot_dono(p_bot text, p_conta text, p_nome text) returns uuid
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from dx_bot_contas where bot = p_bot and conta = p_conta)
    then (select pessoa from dx_bot_contas where bot = p_bot and conta = p_conta)
    else (select id from dx_pessoas where lower(nick) = lower(btrim(p_nome)) order by criado_em limit 1) end
$$;
create or replace function public.dx_bot_aparece(p_pessoa uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from dx_pessoas where id = p_pessoa and visivel and atividade)
$$;

-- ---------- saída: o que o site mostra ----------
-- eventos do servidor: todo mundo. Atividade das pessoas: só quem entrou com o Discord.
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
      where dono is null or dx_bot_aparece(dono)), '[]'));
end $$;

-- inverter: a planilha cresce para baixo (o jogo mais novo é o último)
alter table public.dx_bot_contas add column if not exists inverter boolean not null default false;
create or replace function public.dx_zerados(p_pessoa uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from dx_pessoas where user_id = auth.uid()) then return '{}'; end if;
  if not dx_bot_aparece(p_pessoa) then return '{}'; end if;
  return coalesce((select jsonb_build_object('jogando', x->'jogando', 'jogos', case
      when exists (select 1 from dx_bot_contas c where c.bot = 'planilha' and c.conta = x->>'conta' and c.inverter)
      then (select coalesce(jsonb_agg(j order by o desc), '[]') from jsonb_array_elements(x->'jogos') with ordinality t(j, o))
      else x->'jogos' end)
    from dx_bot_lista('planilha', 'zerados', '60 days') x
    where dx_bot_dono('planilha', x->>'conta', x->>'conta') = p_pessoa
    order by jsonb_array_length(x->'jogos') desc limit 1), '{}');
end $$;

create or replace function public.dx_familias() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from dx_pessoas where user_id = auth.uid()) then return '[]'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'nome', x->>'nome', 'total', x->'total',
      'membros', coalesce((select jsonb_agg(p.id order by p.nick) from dx_pessoas p
        where p.visivel and p.atividade and p.discord_id in (select jsonb_array_elements_text(x->'membros'))), '[]'),
      'compras', coalesce((select jsonb_agg(jsonb_build_object('pessoa', p.id, 'jogo', c->>'jogo', 'capa', c->>'capa', 'link', c->>'link', 'divide', c->'divide', 'em', c->'em') order by (c->>'em')::bigint desc)
        from jsonb_array_elements(x->'compras') c join dx_pessoas p on p.discord_id = c->>'discord' where p.visivel and p.atividade), '[]')
    ) order by x->>'nome') from dx_bot_lista('steam', 'familias', '7 days') x), '[]');
end $$;

-- ---------- pessoa: aparecer ou não ----------
create or replace function public.dx_salvar_atividade(p_mostrar boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update dx_pessoas set atividade = coalesce(p_mostrar, true) where user_id = auth.uid();
  if not found then raise exception 'Entre com o Discord.'; end if;
end $$;

-- ---------- admin ----------
create or replace function public.dx_bot_chave(p_bot text) returns text
language plpgsql security definer set search_path = public as $$
declare k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  insert into dx_bots (bot, resumo) values (p_bot, encode(sha256(convert_to(k, 'utf8')), 'hex'))
  on conflict (bot) do update set resumo = excluded.resumo, criada_em = now();
  return k; -- aparece só desta vez
end $$;
create or replace function public.dx_bot_painel() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  return jsonb_build_object(
    'bots', (select jsonb_object_agg(b.bot, jsonb_build_object('chave', k.bot is not null, 'em', (select max(em) from dx_bot_dados d where d.bot = b.bot)))
      from (values ('steam'), ('lives'), ('planilha')) b(bot) left join dx_bots k on k.bot = b.bot),
    'contas', coalesce((select jsonb_agg(jsonb_build_object('bot', c.bot, 'conta', c.conta, 'nome', c.nome, 'pessoa', dx_bot_dono(c.bot, c.conta, c.nome)) order by c.bot, lower(c.nome)) from (
      select distinct on (bot, conta) * from (
        select 'planilha' bot, x->>'conta' conta, x->>'conta' nome from dx_bot_lista('planilha', 'zerados', '60 days') x
        union all select 'lives', x->>'conta', x->>'nome' from dx_bot_lista('lives', 'canais', '60 days') x
        union all select bot, conta, conta from dx_bot_contas) t order by bot, conta, (nome = conta)) c), '[]'));
end $$;
create or replace function public.dx_bot_ligar(p_bot text, p_conta text, p_pessoa uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  if p_bot not in ('lives', 'planilha') then raise exception 'Bot desconhecido.'; end if;
  insert into dx_bot_contas (bot, conta, pessoa) values (p_bot, p_conta, p_pessoa)
  on conflict (bot, conta) do update set pessoa = excluded.pessoa;
end $$;

revoke all on function public.dx_bot_lista(text, text, interval), public.dx_bot_dono(text, text, text), public.dx_bot_aparece(uuid) from public, anon, authenticated;
revoke all on function public.dx_bot_enviar(text, text, text, jsonb), public.dx_atividade(), public.dx_zerados(uuid), public.dx_familias(), public.dx_salvar_atividade(boolean), public.dx_bot_chave(text), public.dx_bot_painel(), public.dx_bot_ligar(text, text, uuid) from public, anon, authenticated;
grant execute on function public.dx_bot_enviar(text, text, text, jsonb), public.dx_atividade() to anon, authenticated;
grant execute on function public.dx_zerados(uuid), public.dx_familias(), public.dx_salvar_atividade(boolean), public.dx_bot_chave(text), public.dx_bot_painel(), public.dx_bot_ligar(text, text, uuid) to authenticated;
notify pgrst, 'reload schema';
