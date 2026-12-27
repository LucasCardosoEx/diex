-- DiEx: pessoas, feitos e Awards por edição (só tabelas novas)

create table public.dx_feitos (
  id         text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  nome       text not null check (char_length(nome) between 1 and 40),
  descricao  text not null default '' check (char_length(descricao) <= 160),
  icone      text not null default '🏅' check (char_length(icone) <= 8),
  raridade   text not null default 'comum' check (raridade in ('comum','raro','epico','lendario')),
  secao      text not null default 'comunidade' check (secao in ('awards','amigo-oculto','provex','comunidade')),
  titulo     text check (char_length(titulo) between 1 and 40),
  automatico boolean not null default false,
  ordem      int not null default 100
);

create table public.dx_pessoas (
  id         uuid primary key default gen_random_uuid(),
  discord_id text not null unique,
  user_id    uuid unique references auth.users(id) on delete set null,
  slug       text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  nick       text not null check (char_length(nick) between 1 and 40),
  avatar     text,
  bio        text not null default '' check (char_length(bio) <= 200),
  jogo       text not null default '' check (char_length(jogo) <= 80),
  titulo     text references public.dx_feitos(id) on delete set null,
  visivel    boolean not null default true,
  criado_em  timestamptz not null default now()
);

create table public.dx_ganhos (
  id       bigint generated always as identity primary key,
  feito    text not null references public.dx_feitos(id) on delete cascade,
  pessoa   uuid not null references public.dx_pessoas(id) on delete cascade,
  ano      int  not null check (ano between 2020 and 2100),
  detalhe  text not null default '' check (char_length(detalhe) <= 140),
  ganho_em timestamptz not null default now(),
  unique (feito, pessoa, ano)
);
create index dx_ganhos_pessoa on public.dx_ganhos (pessoa);

create table public.aw_edicoes (
  ano     int primary key check (ano between 2020 and 2100),
  nome    text not null,
  fechada boolean not null default false
);
create table public.aw_indicados (
  ano int not null references public.aw_edicoes(ano),
  categoria text not null, indicado text not null,
  primary key (ano, categoria, indicado)
);
create table public.aw_vencedores (
  ano int not null, categoria text not null, indicado text not null,
  primary key (ano, categoria),
  foreign key (ano, categoria, indicado) references public.aw_indicados
);
create table public.aw_votos (
  ano int not null, pessoa uuid not null references public.dx_pessoas(id),
  categoria text not null, indicado text not null,
  votado_em timestamptz not null,
  primary key (ano, pessoa, categoria),
  foreign key (ano, categoria, indicado) references public.aw_indicados
);

-- edição fechada não muda mais, nem pelo painel do Supabase
create function public.aw_trava() returns trigger
language plpgsql set search_path = public as $$
declare a int := case when tg_op = 'INSERT' then new.ano else old.ano end;
begin
  if exists (select 1 from aw_edicoes where ano = a and fechada) then
    raise exception 'A edição % está fechada e não pode ser alterada.', a;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger aw_trava before insert or update or delete on public.aw_votos      for each row execute function public.aw_trava();
create trigger aw_trava before insert or update or delete on public.aw_vencedores for each row execute function public.aw_trava();
create trigger aw_trava before insert or update or delete on public.aw_indicados  for each row execute function public.aw_trava();

-- leitura pública do que já era público; ninguém escreve direto
alter table public.dx_feitos     enable row level security;
alter table public.dx_pessoas    enable row level security;
alter table public.dx_ganhos     enable row level security;
alter table public.aw_edicoes    enable row level security;
alter table public.aw_indicados  enable row level security;
alter table public.aw_vencedores enable row level security;
alter table public.aw_votos      enable row level security;
revoke all on public.dx_feitos, public.dx_pessoas, public.dx_ganhos, public.aw_edicoes,
  public.aw_indicados, public.aw_vencedores, public.aw_votos from public, anon, authenticated;
grant select on public.dx_feitos, public.dx_ganhos, public.aw_edicoes, public.aw_indicados,
  public.aw_vencedores, public.aw_votos to anon, authenticated;
grant select (id, slug, nick, avatar, bio, jogo, titulo, visivel, criado_em) on public.dx_pessoas to anon, authenticated;
create policy "feitos visiveis"     on public.dx_feitos     for select using (true);
create policy "pessoas visiveis"    on public.dx_pessoas    for select using (visivel);
create policy "ganhos visiveis"     on public.dx_ganhos     for select using (true);
create policy "edicoes visiveis"    on public.aw_edicoes    for select using (true);
create policy "indicados visiveis"  on public.aw_indicados  for select using (true);
create policy "vencedores visiveis" on public.aw_vencedores for select using (true);
create policy "votos visiveis"      on public.aw_votos      for select using (true);

create function public.dx_slug(p_nick text) returns text
language plpgsql stable set search_path = public as $$
declare b text; s text; n int := 1;
begin
  b := lower(translate(p_nick, 'ÁÀÂÃÄÉÊÈÍÓÔÕÖÚÜÇáàâãäéêèíóôõöúüç', 'AAAAAEEEIOOOOUUCaaaaaeeeiooooouuc'));
  b := left(trim(both '-' from regexp_replace(b, '[^a-z0-9]+', '-', 'g')), 30);
  if char_length(b) < 2 then b := 'membro'; end if;
  s := b;
  while exists (select 1 from dx_pessoas where slug = s) loop n := n + 1; s := b || '-' || n; end loop;
  return s;
end $$;

-- chamada ao entrar: liga a conta do Discord à pessoa (ou cria) e devolve quem é
create function public.dx_entrar() returns jsonb
language plpgsql security definer set search_path = public as $$
declare d text; p record; r dx_pessoas;
begin
  select provider_id into d from auth.identities where user_id = auth.uid() and provider = 'discord';
  if d is null then raise exception 'Entre com o Discord.'; end if;
  select nick, avatar into p from perfis where id = auth.uid();
  insert into dx_pessoas (discord_id, user_id, slug, nick, avatar)
  values (d, auth.uid(), dx_slug(coalesce(p.nick, 'membro')), coalesce(p.nick, 'Sem nome'), p.avatar)
  on conflict (discord_id) do update set
    user_id = excluded.user_id,
    nick    = coalesce(p.nick, dx_pessoas.nick),
    avatar  = coalesce(p.avatar, dx_pessoas.avatar)
  returning * into r;
  return jsonb_build_object('id', r.id, 'slug', r.slug, 'nick', r.nick, 'avatar', r.avatar,
    'visivel', r.visivel, 'admin', eh_admin());
end $$;

create function public.dx_salvar_perfil(p_bio text, p_jogo text, p_titulo text) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid;
begin
  select id into eu from dx_pessoas where user_id = auth.uid();
  if eu is null then raise exception 'Entre com o Discord.'; end if;
  if nullif(p_titulo, '') is not null and not exists (
    select 1 from dx_ganhos g join dx_feitos f on f.id = g.feito
    where g.pessoa = eu and g.feito = p_titulo and f.titulo is not null)
  then raise exception 'Você ainda não ganhou esse título.'; end if;
  update dx_pessoas set
    bio    = left(btrim(coalesce(p_bio, '')), 200),
    jogo   = left(btrim(regexp_replace(coalesce(p_jogo, ''), '\s+', ' ', 'g')), 80),
    titulo = nullif(p_titulo, '')
  where id = eu;
end $$;

-- feitos calculados a partir do que já aconteceu; só acrescenta
create function public.dx_calcular() returns int
language plpgsql security definer set search_path = public as $$
declare antes int; depois int;
begin
  select count(*) into antes from dx_ganhos;

  -- Awards: só edições fechadas
  with a as (
    select v.ano, v.pessoa, count(*) votos, count(w.indicado) acertos, max(v.votado_em) ultimo,
           (select count(*) from aw_vencedores x where x.ano = v.ano) total
    from aw_votos v join aw_edicoes e on e.ano = v.ano and e.fechada
    left join aw_vencedores w on w.ano = v.ano and w.categoria = v.categoria and w.indicado = v.indicado
    group by 1, 2
  ), r as (select *, rank() over (partition by ano order by acertos desc) pos from a)
  insert into dx_ganhos (feito, pessoa, ano, detalhe)
  select 'vidente', pessoa, ano, acertos || ' de ' || total || ' acertos' from r where pos = 1
  union all select 'bola-de-cristal', pessoa, ano, acertos || ' de ' || total || ' acertos' from r where acertos * 3 >= total
  union all select 'jurado', pessoa, ano, 'Votou nas ' || total || ' categorias' from r where votos = total
  on conflict do nothing;

  -- Amigo Oculto: só edições reveladas. "quem" escolheu o jogo, "tirou" é quem joga
  insert into dx_ganhos (feito, pessoa, ano, detalhe, ganho_em)
  select 'na-roda', p.id, a.ano, '', a.inscrito_em
  from ao_participantes a join ao_edicoes e on e.ano = a.ano and e.fase = 'encerrado'
  join dx_pessoas p on p.user_id = a.user_id
  on conflict do nothing;

  insert into dx_ganhos (feito, pessoa, ano, detalhe, ganho_em)
  select 'zerou', p.id, a.ano, a.jogo, coalesce(a.status_em, now())
  from ao_pares a join ao_edicoes e on e.ano = a.ano and e.fase = 'encerrado'
  join dx_pessoas p on p.user_id = a.tirou where a.status = 'zerado'
  on conflict do nothing;

  insert into dx_ganhos (feito, pessoa, ano, detalhe, ganho_em)
  select 'presente-certeiro', p.id, a.ano, a.jogo, coalesce(a.status_em, now())
  from ao_pares a join ao_edicoes e on e.ano = a.ano and e.fase = 'encerrado'
  join dx_pessoas p on p.user_id = a.quem where a.status = 'zerado' and not a.escolheu_sozinho
  on conflict do nothing;

  insert into dx_ganhos (feito, pessoa, ano, detalhe, ganho_em)
  select distinct on (a.ano) 'primeiro-a-zerar', p.id, a.ano, a.jogo, a.status_em
  from ao_pares a join ao_edicoes e on e.ano = a.ano and e.fase = 'encerrado'
  join dx_pessoas p on p.user_id = a.tirou
  where a.status = 'zerado' and a.status_em is not null
    and not exists (select 1 from dx_ganhos g where g.feito = 'primeiro-a-zerar' and g.ano = a.ano)
  order by a.ano, a.status_em
  on conflict do nothing;

  with s as (
    select ano, autor, count(*) n, rank() over (partition by ano order by count(*) desc) pos
    from ao_sugestoes group by 1, 2)
  insert into dx_ganhos (feito, pessoa, ano, detalhe)
  select 'fonte-de-ideias', p.id, s.ano, s.n || ' sugestões'
  from s join ao_edicoes e on e.ano = s.ano and e.fase = 'encerrado'
  join dx_pessoas p on p.user_id = s.autor
  where s.pos = 1 and not exists (select 1 from dx_ganhos g where g.feito = 'fonte-de-ideias' and g.ano = s.ano)
  on conflict do nothing;

  -- edições antigas, ligadas pelo nome de usuário do Discord
  insert into dx_ganhos (feito, pessoa, ano, detalhe, ganho_em)
  select f.id, p.id, h.ano, case when f.id = 'zerou' then h.jogo else '' end, make_timestamptz(h.ano, 12, 31, 12, 0, 0, 'America/Sao_Paulo')
  from ao_historico h
  join auth.identities i on i.provider = 'discord' and i.identity_data->>'full_name' = h.usuario
  join dx_pessoas p on p.discord_id = i.provider_id
  join dx_feitos f on f.id = 'na-roda' or (f.id = 'zerou' and h.status = 'zerado')
  where h.usuario <> ''
  on conflict do nothing;

  insert into dx_ganhos (feito, pessoa, ano, detalhe)
  select 'veterano', g.pessoa, max(g.ano), count(*) || ' edições'
  from dx_ganhos g where g.feito = 'na-roda'
    and not exists (select 1 from dx_ganhos v where v.feito = 'veterano' and v.pessoa = g.pessoa)
  group by g.pessoa having count(*) >= 3
  on conflict do nothing;

  -- ProvEx: só quem passou
  insert into dx_ganhos (feito, pessoa, ano, detalhe, ganho_em)
  select f.id, p.id, extract(year from t.enviado_em at time zone 'America/Sao_Paulo')::int, '', coalesce(t.avaliado_em, t.enviado_em)
  from qz_tentativas t join dx_pessoas p on p.user_id = t.user_id
  join dx_feitos f on f.id = 'aprovado' or (f.id = 'gabaritou' and t.nota_max > 0 and t.nota >= t.nota_max)
  where t.status = 'aprovado'
  on conflict do nothing;

  -- participou dos três no mesmo ano
  insert into dx_ganhos (feito, pessoa, ano, detalhe)
  select 'triplice-coroa', p.id, y.ano, ''
  from dx_pessoas p cross join (select ano from aw_edicoes where fechada) y
  where exists (select 1 from aw_votos v where v.pessoa = p.id and v.ano = y.ano)
    and exists (select 1 from dx_ganhos g where g.pessoa = p.id and g.ano = y.ano and g.feito = 'na-roda')
    and exists (select 1 from dx_ganhos g where g.pessoa = p.id and g.ano = y.ano and g.feito = 'aprovado')
  on conflict do nothing;

  select count(*) into depois from dx_ganhos;
  return depois - antes;
end $$;

create function public.dx_conferir_feitos() returns int
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  return dx_calcular();
end $$;

create function public.dx_salvar_feito(p_id text, p_nome text, p_descricao text, p_icone text, p_raridade text, p_secao text, p_titulo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  insert into dx_feitos (id, nome, descricao, icone, raridade, secao, titulo)
  values (p_id, btrim(p_nome), btrim(coalesce(p_descricao, '')), coalesce(nullif(btrim(p_icone), ''), '🏅'), p_raridade, p_secao, nullif(btrim(p_titulo), ''))
  on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, icone = excluded.icone,
    raridade = excluded.raridade, secao = excluded.secao, titulo = excluded.titulo;
end $$;

create function public.dx_dar_feito(p_feito text, p_pessoa uuid, p_ano int, p_detalhe text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  insert into dx_ganhos (feito, pessoa, ano, detalhe) values (p_feito, p_pessoa, p_ano, left(btrim(coalesce(p_detalhe, '')), 140))
  on conflict (feito, pessoa, ano) do update set detalhe = excluded.detalhe;
end $$;

create function public.dx_tirar_feito(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare g dx_ganhos;
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  delete from dx_ganhos where id = p_id returning * into g;
  update dx_pessoas set titulo = null where id = g.pessoa and titulo = g.feito
    and not exists (select 1 from dx_ganhos x where x.pessoa = g.pessoa and x.feito = g.feito);
end $$;

revoke all on function public.aw_trava(), public.dx_slug(text), public.dx_calcular() from public, anon, authenticated;
revoke all on function public.dx_entrar(), public.dx_salvar_perfil(text, text, text), public.dx_conferir_feitos(),
  public.dx_salvar_feito(text, text, text, text, text, text, text), public.dx_dar_feito(text, uuid, int, text),
  public.dx_tirar_feito(bigint) from public, anon;
grant execute on function public.dx_entrar(), public.dx_salvar_perfil(text, text, text), public.dx_conferir_feitos(),
  public.dx_salvar_feito(text, text, text, text, text, text, text), public.dx_dar_feito(text, uuid, int, text),
  public.dx_tirar_feito(bigint) to authenticated;

insert into public.dx_feitos (id, nome, descricao, icone, raridade, secao, titulo, automatico, ordem) values
  ('vidente',           'Vidente do DiEx',    'Mais acertos na votação do Awards',                    '🔮', 'lendario', 'awards',       'Vidente do DiEx',     true, 10),
  ('primeiro-a-zerar',  'Primeiro a Zerar',   'Zerou o jogo do Amigo Oculto antes de todo mundo',     '⚡', 'lendario', 'amigo-oculto', 'Primeiro a Zerar',    true, 20),
  ('gabaritou',         'Gabaritou',          'Tirou nota máxima no ProvEx',                          '💯', 'epico',    'provex',       'Gabarito do DiEx',    true, 30),
  ('fonte-de-ideias',   'Fonte de Ideias',    'Quem mais sugeriu jogos no Amigo Oculto',              '💡', 'epico',    'amigo-oculto', 'Fonte de Ideias',     true, 40),
  ('veterano',          'Veterano da Roda',   'Participou de 3 edições do Amigo Oculto',              '🎖️', 'epico',    'amigo-oculto', 'Veterano da Roda',    true, 50),
  ('triplice-coroa',    'Tríplice Coroa',     'Awards, Amigo Oculto e ProvEx no mesmo ano',           '👑', 'epico',    'comunidade',   'Tríplice Coroa',      true, 60),
  ('zerou',             'Zerou o Presente',   'Zerou o jogo que ganhou no Amigo Oculto',              '🏁', 'raro',     'amigo-oculto', 'Zerador',             true, 70),
  ('presente-certeiro', 'Presente Certeiro',  'O jogo que escolheu para alguém foi zerado',           '🎯', 'raro',     'amigo-oculto', 'Presente Certeiro',   true, 80),
  ('bola-de-cristal',   'Bola de Cristal',    'Acertou um terço ou mais dos vencedores do Awards',    '✨', 'raro',     'awards',       null,                  true, 90),
  ('aprovado',          'Aprovado no ProvEx', 'Passou na prova do cargo do DiEx',                     '📜', 'raro',     'provex',       'Aprovado no DiEx',    true, 100),
  ('jurado',            'Jurado Completo',    'Votou em todas as categorias do Awards',               '🗳️', 'comum',    'awards',       null,                  true, 110),
  ('na-roda',           'Na Roda',            'Participou do Amigo Oculto',                           '🎁', 'comum',    'amigo-oculto', null,                  true, 120);