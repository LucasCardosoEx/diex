-- Rezz Academy Awards: nas categorias "indicacao", a galera sugere e vota nas sugestões,
-- e quem organiza aprova (vira indicado). Rodar depois de rezz.sql. Pode rodar de novo.
create table if not exists public.rz_sugestoes (
  id bigint generated always as identity primary key,
  ano int not null, categoria text not null,
  chave text not null, titulo text not null check (char_length(titulo) between 1 and 90),
  autor uuid references public.dx_pessoas(id),
  fora boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (ano, categoria, chave),
  foreign key (ano, categoria) references public.rz_categorias(ano, id)
);
create table if not exists public.rz_apoios (
  ano int not null,
  sugestao bigint not null references public.rz_sugestoes(id) on delete cascade,
  pessoa uuid not null references public.dx_pessoas(id),
  primary key (sugestao, pessoa)
);
create or replace trigger rz_trava before insert or update or delete on public.rz_sugestoes for each row execute function public.rz_trava();
create or replace trigger rz_trava before insert or update or delete on public.rz_apoios    for each row execute function public.rz_trava();

-- cada pessoa tem 4 votos por categoria; sugerir já usa um
create or replace function public.rz_apoiar(p_id bigint, p_sim boolean) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := rz_eu(); s rz_sugestoes;
begin
  if eu is null then raise exception 'Entre com o Discord para votar.'; end if;
  select * into s from rz_sugestoes where id = p_id;
  if s.id is null then raise exception 'Essa sugestão não existe mais.'; end if;
  if rz_fase(s.ano) is distinct from 'indicados' then raise exception 'As sugestões já encerraram.'; end if;
  perform pg_advisory_xact_lock(hashtext(eu::text));
  if not p_sim then
    delete from rz_apoios where sugestao = p_id and pessoa = eu;
    -- quem sugeriu desistiu e ninguém mais apoiou: some
    if s.autor = eu and not exists (select 1 from rz_apoios where sugestao = p_id)
       and not exists (select 1 from rz_indicados where ano = s.ano and categoria = s.categoria and indicado = 'x-' || s.chave) then
      delete from rz_sugestoes where id = p_id;
    end if;
    return;
  end if;
  if s.fora then raise exception 'Essa sugestão ficou de fora.'; end if;
  if exists (select 1 from rz_apoios where sugestao = p_id and pessoa = eu) then return; end if;
  if (select count(*) from rz_apoios a join rz_sugestoes x on x.id = a.sugestao
      where a.pessoa = eu and x.ano = s.ano and x.categoria = s.categoria) >= 4 then
    raise exception 'Você já usou seus 4 votos aqui. Tire um para votar em outro.';
  end if;
  insert into rz_apoios values (s.ano, p_id, eu);
end $$;
create or replace function public.rz_sugerir(p_ano int, p_categoria text, p_titulo text) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := rz_eu(); t text := left(regexp_replace(btrim(coalesce(p_titulo, '')), '\s+', ' ', 'g'), 90); k text := rz_chave(t); i bigint;
begin
  if eu is null then raise exception 'Entre com o Discord para sugerir.'; end if;
  if rz_fase(p_ano) is distinct from 'indicados' then raise exception 'As sugestões já encerraram.'; end if;
  if not exists (select 1 from rz_categorias where ano = p_ano and id = p_categoria and modo = 'indicacao') then raise exception 'Esta categoria não recebe sugestões.'; end if;
  if char_length(k) < 2 then raise exception 'Escreva um pouco mais.'; end if;
  insert into rz_sugestoes (ano, categoria, chave, titulo, autor) values (p_ano, p_categoria, k, t, eu) on conflict (ano, categoria, chave) do nothing;
  select id into i from rz_sugestoes where ano = p_ano and categoria = p_categoria and chave = k;
  perform rz_apoiar(i, true); -- já existia? conta como voto nela
end $$;

-- ---------- quem organiza ----------
create or replace function public.rz_sug_mover(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare s rz_sugestoes;
begin
  select * into s from rz_sugestoes where id = p_id;
  perform rz_exige(s.ano, array['indicados']);
  if p_status = 'aprovada' then
    insert into rz_fichas (id, titulo) values ('x-' || s.chave, s.titulo) on conflict (id) do nothing;
    insert into rz_indicados values (s.ano, s.categoria, 'x-' || s.chave) on conflict do nothing;
  elsif p_status in ('pendente','recusada') then
    delete from rz_indicados where ano = s.ano and categoria = s.categoria and indicado = 'x-' || s.chave;
  else raise exception 'Situação desconhecida.';
  end if;
  update rz_sugestoes set fora = (p_status = 'recusada') where id = p_id;
end $$;
-- se o nome novo já existe na categoria, as duas viram uma e os votos se somam
create or replace function public.rz_sug_renomear(p_id bigint, p_titulo text) returns void
language plpgsql security definer set search_path = public as $$
declare s rz_sugestoes; t text := left(regexp_replace(btrim(coalesce(p_titulo, '')), '\s+', ' ', 'g'), 90); k text := rz_chave(t); o bigint;
begin
  select * into s from rz_sugestoes where id = p_id;
  perform rz_exige(s.ano, array['indicados']);
  if k = '' then raise exception 'Escreva o nome certo.'; end if;
  if k <> s.chave and exists (select 1 from rz_indicados where ano = s.ano and categoria = s.categoria and indicado = 'x-' || s.chave) then
    raise exception 'Tire dos indicados antes de mudar o nome.';
  end if;
  select id into o from rz_sugestoes where ano = s.ano and categoria = s.categoria and chave = k and id <> p_id;
  if o is null then
    update rz_sugestoes set chave = k, titulo = t where id = p_id;
  else
    insert into rz_apoios select ano, o, pessoa from rz_apoios where sugestao = p_id on conflict do nothing;
    delete from rz_sugestoes where id = p_id;
  end if;
end $$;
create or replace function public.rz_sug_apagar(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare s rz_sugestoes;
begin
  select * into s from rz_sugestoes where id = p_id;
  perform rz_exige(s.ano, array['indicados']);
  delete from rz_indicados where ano = s.ano and categoria = s.categoria and indicado = 'x-' || s.chave;
  delete from rz_sugestoes where id = p_id;
end $$;

create or replace function public.rz_apagar_edicao(p_ano int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rz_exige(p_ano, array['indicados','votacao','encerrada']);
  if exists (select 1 from rz_votos where ano = p_ano and pessoa is distinct from rz_eu())
     or exists (select 1 from rz_apoios where ano = p_ano and pessoa is distinct from rz_eu())
     or exists (select 1 from rz_citacoes where ano = p_ano and pessoa is distinct from rz_eu()) then
    raise exception 'Outras pessoas já participaram desta edição.';
  end if;
  delete from rz_votos where ano = p_ano;
  delete from rz_sugestoes where ano = p_ano;
  delete from rz_citacoes where ano = p_ano;
  delete from rz_vencedores where ano = p_ano;
  delete from rz_indicados where ano = p_ano;
  delete from rz_edicoes where ano = p_ano;
end $$;
create or replace function public.rz_salvar_categoria(p_ano int, p_id text, p_nome text, p_descricao text, p_ordem int, p_modo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rz_exige(p_ano, array['indicados']);
  if exists (select 1 from rz_categorias where ano = p_ano and id = p_id and modo <> p_modo) and exists (select 1 from rz_sugestoes where ano = p_ano and categoria = p_id) then
    raise exception 'Esta categoria já tem sugestões: não dá para trocar o tipo.';
  end if;
  insert into rz_categorias (ano, id, nome, descricao, ordem, modo)
  values (p_ano, p_id, btrim(p_nome), btrim(coalesce(p_descricao, '')),
    coalesce(p_ordem, (select coalesce(max(ordem), 0) + 1 from rz_categorias where ano = p_ano and modo = p_modo)), p_modo)
  on conflict (ano, id) do update set nome = excluded.nome, descricao = excluded.descricao, modo = excluded.modo, ordem = coalesce(p_ordem, rz_categorias.ordem);
end $$;
create or replace function public.rz_apagar_categoria(p_ano int, p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rz_exige(p_ano, array['indicados']);
  if exists (select 1 from rz_apoios a join rz_sugestoes s on s.id = a.sugestao where s.ano = p_ano and s.categoria = p_id and a.pessoa is distinct from rz_eu())
     or exists (select 1 from rz_citacoes where ano = p_ano and categoria = p_id and pessoa is distinct from rz_eu()) then
    raise exception 'Outras pessoas já participaram desta categoria.';
  end if;
  delete from rz_sugestoes where ano = p_ano and categoria = p_id;
  delete from rz_citacoes where ano = p_ano and categoria = p_id;
  delete from rz_indicados where ano = p_ano and categoria = p_id;
  delete from rz_categorias where ano = p_ano and id = p_id;
end $$;

-- o jeito antigo (4 indicações em segredo) sai de uso. O que foi escrito fica guardado e ninguém lê pelo site.
drop function if exists public.rz_citar(int, text, text[], int), public.rz_juntar(int, text, text, text),
  public.rz_por_citado(int, text, text), public.rz_tirar_citado(int, text, text);
revoke all on public.rz_citacoes from anon, authenticated;

do $$ declare t text; f record; begin
  foreach t in array array['rz_sugestoes','rz_apoios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('drop policy if exists "leitura" on public.%I', t);
    execute format('create policy "leitura" on public.%I for select using (true)', t);
    begin execute 'alter publication supabase_realtime add table public.' || t; exception when duplicate_object then null; end;
  end loop;
  for f in select p.oid::regprocedure::text a from pg_proc p where p.pronamespace = 'public'::regnamespace
           and p.proname in ('rz_apoiar','rz_sugerir','rz_sug_mover','rz_sug_renomear','rz_sug_apagar') loop
    execute 'revoke all on function ' || f.a || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f.a || ' to authenticated';
  end loop;
end $$;

update public.rz_edicoes set nome = 'Rezz Academy Awards' where ano = 2026 and nome = 'Rezz Academy';
update public.rz_categorias set descricao = 'Sugira um filme do ano e vote nos dos outros. Os aprovados viram indicados.' where ano = 2026 and id = 'melhor-filme' and descricao like 'Indique até 4%';
update public.rz_categorias set descricao = 'Sugira um ator do ano e vote nos dos outros. Os aprovados viram indicados.' where ano = 2026 and id = 'melhor-ator' and descricao like 'Indique até 4%';
do $$ begin
  execute replace(pg_get_functiondef('public.rz_abrir_edicao(int,text,timestamptz,timestamptz)'::regprocedure), '''Rezz Academy ''', '''Rezz Academy Awards ''');
end $$;
-- o que o ArthasEx já tinha indicado vira sugestão com o voto dele (só na primeira vez)
do $$ begin
  if not exists (select 1 from public.rz_sugestoes) then
    insert into public.rz_sugestoes (ano, categoria, chave, titulo, autor)
    select c.ano, c.categoria, c.chave, c.titulo, c.pessoa from public.rz_citacoes c join public.dx_pessoas p on p.id = c.pessoa and p.slug = 'arthasex' order by c.categoria, c.ordem;
    insert into public.rz_apoios select ano, id, autor from public.rz_sugestoes;
  end if;
end $$;
notify pgrst, 'reload schema';
select (select nome from public.rz_edicoes where ano = 2026) nome, (select count(*) from public.rz_sugestoes) sugestoes, (select count(*) from public.rz_apoios) votos;
