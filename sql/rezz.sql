-- Rezz Academy: evento à parte, com o mesmo motor do DiEx Awards e tabelas próprias (rz_).
-- Só acrescenta: nada das tabelas aw_, ao_, qz_ ou dx_ muda. Pode rodar de novo.
-- As funções iguais são copiadas das do Awards (aw_ vira rz_, admin vira quem organiza).

create table if not exists public.rz_edicoes (
  ano int primary key check (ano between 2020 and 2100),
  nome text not null check (char_length(nome) between 1 and 60),
  fechada boolean not null default false,
  indicados_ate timestamptz, votacao_ate timestamptz,
  votacao_aberta boolean not null default true
);
-- modo: "bolao" = votar entre os indicados; "indicacao" = cada um escreve até 4 e escolhe um vencedor
create table if not exists public.rz_categorias (
  ano int not null references public.rz_edicoes(ano) on delete cascade,
  id text not null check (id ~ '^[a-z0-9-]{2,40}$'),
  nome text not null check (char_length(nome) between 1 and 60),
  descricao text not null default '' check (char_length(descricao) <= 300),
  ordem int not null default 0,
  modo text not null default 'bolao' check (modo in ('bolao','indicacao')),
  primary key (ano, id)
);
create table if not exists public.rz_fichas (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  titulo text not null check (char_length(titulo) between 1 and 90),
  sub text not null default '' check (char_length(sub) <= 90),
  imagem text not null default '' check (char_length(imagem) <= 200)
);
create table if not exists public.rz_indicados (
  ano int not null references public.rz_edicoes(ano),
  categoria text not null, indicado text not null references public.rz_fichas(id),
  primary key (ano, categoria, indicado)
);
create table if not exists public.rz_vencedores (
  ano int not null, categoria text not null, indicado text not null,
  primary key (ano, categoria),
  foreign key (ano, categoria, indicado) references public.rz_indicados
);
create table if not exists public.rz_votos (
  ano int not null, pessoa uuid not null references public.dx_pessoas(id),
  categoria text not null, indicado text not null, votado_em timestamptz not null default now(),
  primary key (ano, pessoa, categoria),
  foreign key (ano, categoria, indicado) references public.rz_indicados
);
-- o que cada um escreveu nas categorias de indicação: segredo até a apuração
create table if not exists public.rz_citacoes (
  ano int not null, categoria text not null,
  pessoa uuid not null references public.dx_pessoas(id),
  chave text not null, titulo text not null check (char_length(titulo) between 1 and 90),
  vencedor boolean not null default false, ordem int not null,
  primary key (ano, categoria, pessoa, chave),
  foreign key (ano, categoria) references public.rz_categorias(ano, id)
);
create table if not exists public.rz_organizadores (pessoa uuid primary key references public.dx_pessoas(id));

create or replace function public.rz_organiza() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(eh_admin(), false) or exists (
    select 1 from rz_organizadores o join dx_pessoas p on p.id = o.pessoa where p.user_id = auth.uid());
$$;

-- ---------- funções iguais às do Awards ----------
do $$ declare n text; d text; begin
  foreach n in array array['aw_trava','aw_fase','aw_exige','aw_eu','aw_votar','aw_salvar_datas','aw_fechar_edicao',
                           'aw_limpar_indicados','aw_tirar_indicado','aw_por_indicado','aw_salvar_ficha','aw_definir_vencedor'] loop
    d := pg_get_functiondef((select oid from pg_proc where pronamespace = 'public'::regnamespace and proname = n));
    d := replace(d, 'aw_', 'rz_');
    d := replace(d, 'eh_admin()', 'rz_organiza()');
    d := replace(d, 'Só o admin pode fazer isso.', 'Só quem organiza pode fazer isso.');
    d := replace(d, 'return dx_calcular();', 'return 0;'); -- os feitos são só do DiEx Awards
    execute d;
  end loop;
end $$;

do $$ declare t text; begin
  foreach t in array array['rz_categorias','rz_indicados','rz_vencedores','rz_votos','rz_citacoes'] loop
    execute format('drop trigger if exists rz_trava on public.%I', t);
    execute format('create trigger rz_trava before insert or update or delete on public.%I for each row execute function public.rz_trava()', t);
  end loop;
end $$;

-- ---------- edição e categorias ----------
create or replace function public.rz_abrir_edicao(p_ano int, p_nome text, p_indicados_ate timestamptz, p_votacao_ate timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare base int;
begin
  if not rz_organiza() then raise exception 'Só quem organiza pode fazer isso.'; end if;
  if exists (select 1 from rz_edicoes where ano = p_ano) then raise exception 'A edição % já existe.', p_ano; end if;
  if exists (select 1 from rz_edicoes where not fechada) then raise exception 'Feche a edição atual antes de abrir outra.'; end if;
  if p_indicados_ate is not null and p_votacao_ate <= p_indicados_ate then raise exception 'A votação precisa terminar depois do fechamento dos indicados.'; end if;
  select max(ano) into base from rz_edicoes;
  insert into rz_edicoes (ano, nome, indicados_ate, votacao_ate)
  values (p_ano, coalesce(nullif(btrim(p_nome), ''), 'Rezz Academy ' || p_ano), p_indicados_ate, p_votacao_ate);
  insert into rz_categorias select p_ano, id, nome, descricao, ordem, modo from rz_categorias where ano = base;
end $$;
create or replace function public.rz_renomear(p_ano int, p_nome text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rz_exige(p_ano, array['indicados','votacao','encerrada']);
  update rz_edicoes set nome = btrim(p_nome) where ano = p_ano;
end $$;
create or replace function public.rz_apagar_edicao(p_ano int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rz_exige(p_ano, array['indicados','votacao','encerrada']);
  if exists (select 1 from rz_votos where ano = p_ano and pessoa is distinct from rz_eu())
     or exists (select 1 from rz_citacoes where ano = p_ano and pessoa is distinct from rz_eu()) then
    raise exception 'Outras pessoas já participaram desta edição.';
  end if;
  delete from rz_votos where ano = p_ano;
  delete from rz_citacoes where ano = p_ano;
  delete from rz_vencedores where ano = p_ano;
  delete from rz_indicados where ano = p_ano;
  delete from rz_edicoes where ano = p_ano;
end $$;
create or replace function public.rz_salvar_categoria(p_ano int, p_id text, p_nome text, p_descricao text, p_ordem int, p_modo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rz_exige(p_ano, array['indicados']);
  if exists (select 1 from rz_categorias where ano = p_ano and id = p_id and modo <> p_modo) and (
       exists (select 1 from rz_citacoes where ano = p_ano and categoria = p_id)
    or exists (select 1 from rz_indicados where ano = p_ano and categoria = p_id)) then
    raise exception 'Esta categoria já tem indicados: não dá para trocar o tipo.';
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
  if exists (select 1 from rz_citacoes where ano = p_ano and categoria = p_id and pessoa is distinct from rz_eu()) then
    raise exception 'Outras pessoas já indicaram nesta categoria.';
  end if;
  delete from rz_citacoes where ano = p_ano and categoria = p_id;
  delete from rz_indicados where ano = p_ano and categoria = p_id;
  delete from rz_categorias where ano = p_ano and id = p_id;
end $$;

-- ---------- indicações livres ----------
-- "Superman", "SUPERMAN!" e " superman " contam como o mesmo
create or replace function public.rz_chave(p text) returns text
language sql immutable set search_path = public as $$
  select left(trim(both '-' from regexp_replace(lower(translate(coalesce(p, ''),
    'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ', 'AAAAAEEEEIIIIOOOOOUUUUCNaaaaaeeeeiiiiooooouuuucn')), '[^a-z0-9]+', '-', 'g')), 50);
$$;
create or replace function public.rz_citar(p_ano int, p_categoria text, p_titulos text[], p_vencedor int) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := rz_eu(); t text; k text; i int := 0; ks text[] := '{}';
begin
  if eu is null then raise exception 'Entre com o Discord para indicar.'; end if;
  if rz_fase(p_ano) is null or rz_fase(p_ano) not in ('indicados','votacao') then raise exception 'As indicações já encerraram.'; end if;
  if not exists (select 1 from rz_categorias where ano = p_ano and id = p_categoria and modo = 'indicacao') then raise exception 'Esta categoria não recebe indicações.'; end if;
  if coalesce(array_length(p_titulos, 1), 0) not between 1 and 4 then raise exception 'Indique de 1 a 4.'; end if;
  if p_vencedor is null or p_vencedor not between 1 and array_length(p_titulos, 1) then raise exception 'Escolha qual deles vence.'; end if;
  delete from rz_citacoes where ano = p_ano and categoria = p_categoria and pessoa = eu;
  foreach t in array p_titulos loop
    i := i + 1;
    t := left(regexp_replace(btrim(coalesce(t, '')), '\s+', ' ', 'g'), 90);
    k := rz_chave(t);
    if k = '' then raise exception 'Escreva o nome do indicado %.', i; end if;
    if k = any (ks) then raise exception '"%" está repetido.', t; end if;
    ks := ks || k;
    insert into rz_citacoes values (p_ano, p_categoria, eu, k, t, i = p_vencedor, i);
  end loop;
end $$;
-- quem organiza junta nomes escritos de jeitos diferentes
create or replace function public.rz_juntar(p_ano int, p_categoria text, p_chave text, p_titulo text) returns void
language plpgsql security definer set search_path = public as $$
declare k text := rz_chave(p_titulo);
begin
  perform rz_exige(p_ano, array['indicados','votacao','encerrada']);
  if k = '' then raise exception 'Escreva o nome certo.'; end if;
  if exists (select 1 from rz_indicados where ano = p_ano and categoria = p_categoria and indicado in ('x-' || p_chave, 'x-' || k)) and k <> p_chave then
    raise exception 'Tire dos indicados antes de juntar.';
  end if;
  if k <> p_chave then
    -- quem escreveu os dois fica com um só, e continua com o voto de vencedor
    update rz_citacoes a set vencedor = true from rz_citacoes b
      where a.ano = p_ano and a.categoria = p_categoria and a.chave = k
        and b.ano = p_ano and b.categoria = p_categoria and b.chave = p_chave and b.pessoa = a.pessoa and b.vencedor;
    delete from rz_citacoes b using rz_citacoes a
      where a.ano = p_ano and a.categoria = p_categoria and a.chave = k
        and b.ano = p_ano and b.categoria = p_categoria and b.chave = p_chave and b.pessoa = a.pessoa;
  end if;
  update rz_citacoes set chave = k, titulo = left(btrim(p_titulo), 90) where ano = p_ano and categoria = p_categoria and chave in (p_chave, k);
end $$;
-- na apuração, quem organiza põe os mais citados como indicados (aí todo mundo vê)
create or replace function public.rz_por_citado(p_ano int, p_categoria text, p_chave text) returns void
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  perform rz_exige(p_ano, array['encerrada']);
  select titulo into t from rz_citacoes where ano = p_ano and categoria = p_categoria and chave = p_chave
    group by titulo order by count(*) desc, titulo desc limit 1; -- o jeito mais usado de escrever
  if t is null then raise exception 'Ninguém indicou isso.'; end if;
  insert into rz_fichas (id, titulo) values ('x-' || p_chave, t) on conflict (id) do nothing;
  insert into rz_indicados values (p_ano, p_categoria, 'x-' || p_chave) on conflict do nothing;
end $$;
create or replace function public.rz_tirar_citado(p_ano int, p_categoria text, p_chave text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform rz_exige(p_ano, array['encerrada']);
  delete from rz_vencedores where ano = p_ano and categoria = p_categoria and indicado = 'x-' || p_chave;
  delete from rz_indicados where ano = p_ano and categoria = p_categoria and indicado = 'x-' || p_chave;
end $$;

-- ---------- leitura ----------
do $$ declare t text; begin
  foreach t in array array['rz_edicoes','rz_categorias','rz_fichas','rz_indicados','rz_vencedores','rz_votos','rz_citacoes','rz_organizadores'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('drop policy if exists "leitura" on public.%I', t);
    if t in ('rz_edicoes','rz_categorias','rz_fichas','rz_indicados','rz_votos') then
      execute format('grant select on public.%I to anon, authenticated', t);
      execute format('create policy "leitura" on public.%I for select using (true)', t);
    end if;
  end loop;
end $$;
grant select on public.rz_vencedores to anon, authenticated;
create policy "leitura" on public.rz_vencedores for select using (public.rz_fase(ano) in ('encerrada','fechada') or public.rz_organiza());
grant select on public.rz_citacoes to authenticated;
create policy "leitura" on public.rz_citacoes for select using (pessoa = public.rz_eu() or public.rz_organiza());

do $$ declare f record; begin
  for f in select p.oid::regprocedure::text a, p.proname n from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname like 'rz\_%' loop
    execute 'revoke all on function ' || f.a || ' from public, anon, authenticated';
    if f.n not in ('rz_trava','rz_exige','rz_chave') then execute 'grant execute on function ' || f.a || ' to authenticated'; end if;
  end loop;
end $$;
grant execute on function public.rz_fase(int), public.rz_organiza() to anon;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rz-imagens', 'rz-imagens', true, 1048576, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;
drop policy if exists "rz organizador envia imagem" on storage.objects;
create policy "rz organizador envia imagem" on storage.objects for insert to authenticated
  with check (bucket_id = 'rz-imagens' and public.rz_organiza());

do $$ declare t text; begin
  foreach t in array array['rz_edicoes','rz_votos','rz_vencedores','rz_indicados'] loop
    begin execute 'alter publication supabase_realtime add table public.' || t;
    exception when duplicate_object then null; end;
  end loop;
end $$;

-- ---------- começo ----------
insert into public.rz_organizadores select id from public.dx_pessoas where slug = 'rezz' on conflict do nothing;
insert into public.rz_edicoes (ano, nome) values (2026, 'Rezz Academy') on conflict do nothing;
insert into public.rz_categorias (ano, id, nome, descricao, ordem, modo)
select 2026, v.* from (values
  ('melhor-filme', 'Melhor Filme', 'Indique até 4 filmes do ano e marque o que merece vencer.', 901, 'indicacao'),
  ('melhor-ator',  'Melhor Ator',  'Indique até 4 atores do ano e marque o que merece vencer.', 902, 'indicacao')) v
where not exists (select 1 from public.rz_categorias where ano = 2026);
-- os jogos já cadastrados no Awards ficam prontos para buscar
insert into public.rz_fichas select id, titulo, sub, imagem from public.aw_fichas where imagem not like 'up/%' on conflict (id) do nothing;
notify pgrst, 'reload schema';
select (select count(*) from public.rz_organizadores) organizadores, (select count(*) from public.rz_categorias) categorias, (select count(*) from public.rz_fichas) jogos;
