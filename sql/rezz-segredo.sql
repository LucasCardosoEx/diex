-- Rezz Academy Awards: nas categorias de sugestão, os votos são secretos e cada um já marca o seu vencedor.
-- Só o dono do evento (rz_organizadores) vê os votos dos outros; nem o admin do site vê. Pode rodar de novo.
create or replace function public.rz_ve_votos() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rz_organizadores o join dx_pessoas p on p.id = o.pessoa where p.user_id = auth.uid());
$$;

-- o vencedor de cada um, escolhido ainda nas sugestões
create table if not exists public.rz_escolhas (
  ano int not null, categoria text not null,
  pessoa uuid not null references public.dx_pessoas(id),
  sugestao bigint not null references public.rz_sugestoes(id) on delete cascade,
  primary key (ano, categoria, pessoa)
);
alter table public.rz_escolhas enable row level security;
revoke all on public.rz_escolhas from public, anon, authenticated;
grant select on public.rz_escolhas to authenticated;
drop policy if exists "leitura" on public.rz_escolhas;
create policy "leitura" on public.rz_escolhas for select using (pessoa = (select public.rz_eu()) or (select public.rz_ve_votos()));
create or replace trigger rz_trava before insert or update or delete on public.rz_escolhas for each row execute function public.rz_trava();

-- quem lê o quê
drop policy if exists "leitura" on public.rz_apoios;
create policy "leitura" on public.rz_apoios for select using (pessoa = (select public.rz_eu()) or (select public.rz_ve_votos()));
drop policy if exists "leitura" on public.rz_votos;
create policy "leitura" on public.rz_votos for select using (
  pessoa = (select public.rz_eu()) or (select public.rz_ve_votos())
  or exists (select 1 from public.rz_categorias c where c.ano = rz_votos.ano and c.id = rz_votos.categoria and c.modo = 'bolao'));
-- quem sugeriu também votou: o autor só aparece para ele mesmo e para o dono
revoke select on public.rz_sugestoes from anon, authenticated;
grant select (id, ano, categoria, chave, titulo, fora, criado_em, imagem) on public.rz_sugestoes to anon, authenticated;
create or replace function public.rz_visao(p_ano int) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ve', rz_ve_votos(), 'autores', coalesce((
    select jsonb_object_agg(id, autor) from rz_sugestoes where ano = p_ano and autor is not null and (autor = rz_eu() or rz_ve_votos())), '{}'));
$$;
-- ao tirar um voto, o aviso ao vivo levaria quem tirou e de onde: os votos secretos saem do ao vivo
do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rz_apoios') then
    alter publication supabase_realtime drop table public.rz_apoios;
  end if;
end $$;

create or replace function public.rz_escolher(p_id bigint, p_sim boolean) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := rz_eu(); s rz_sugestoes; dentro boolean;
begin
  if eu is null then raise exception 'Entre com o Discord para votar.'; end if;
  select * into s from rz_sugestoes where id = p_id;
  if s.id is null then raise exception 'Essa sugestão não existe mais.'; end if;
  if rz_fase(s.ano) is distinct from 'indicados' then raise exception 'As sugestões já encerraram.'; end if;
  perform pg_advisory_xact_lock(hashtext(eu::text));
  dentro := exists (select 1 from rz_indicados where ano = s.ano and categoria = s.categoria and indicado = 'x-' || s.chave);
  if p_sim then
    if s.fora then raise exception '"%" ficou de fora.', s.titulo; end if;
    if not dentro and not exists (select 1 from rz_apoios where sugestao = p_id and pessoa = eu) then
      raise exception 'Vote em "%" antes de marcar como vencedor.', s.titulo;
    end if;
    insert into rz_escolhas values (s.ano, s.categoria, eu, p_id)
      on conflict (ano, categoria, pessoa) do update set sugestao = excluded.sugestao;
  else
    delete from rz_escolhas where sugestao = p_id and pessoa = eu;
  end if;
  -- se já é um dos indicados, vale como o voto da pessoa quando a votação abrir
  delete from rz_votos where ano = s.ano and categoria = s.categoria and pessoa = eu;
  if p_sim and dentro then insert into rz_votos (ano, pessoa, categoria, indicado) values (s.ano, eu, s.categoria, 'x-' || s.chave); end if;
end $$;

-- aprovou: quem marcou como vencedor já fica com o voto; saiu dos indicados: o voto sai junto e a marca continua
create or replace function public.rz_leva_votos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from rz_categorias where ano = old.ano and id = old.categoria and modo = 'indicacao') then
      delete from rz_votos where ano = old.ano and categoria = old.categoria and indicado = old.indicado;
    end if;
    return old;
  end if;
  insert into rz_votos (ano, pessoa, categoria, indicado)
    select e.ano, e.pessoa, e.categoria, new.indicado from rz_escolhas e join rz_sugestoes s on s.id = e.sugestao
    where s.ano = new.ano and s.categoria = new.categoria and 'x-' || s.chave = new.indicado on conflict do nothing;
  return null;
end $$;
create or replace trigger rz_leva_votos after insert on public.rz_indicados for each row execute function public.rz_leva_votos();
create or replace trigger rz_tira_votos before delete on public.rz_indicados for each row execute function public.rz_leva_votos();

create or replace function public.rz_apoiar(p_id bigint, p_sim boolean) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := rz_eu(); s rz_sugestoes;
begin
  if eu is null then raise exception 'Entre com o Discord para votar.'; end if;
  select * into s from rz_sugestoes where id = p_id;
  if s.id is null then raise exception 'Essa sugestão não existe mais.'; end if;
  if rz_fase(s.ano) is distinct from 'indicados' then raise exception 'As sugestões já encerraram.'; end if;
  if s.fora then raise exception '"%" ficou de fora.', s.titulo; end if;
  if exists (select 1 from rz_indicados where ano = s.ano and categoria = s.categoria and indicado = 'x-' || s.chave) then
    raise exception '"%" já é um dos indicados.', s.titulo;
  end if;
  perform pg_advisory_xact_lock(hashtext(eu::text));
  if not p_sim then
    delete from rz_escolhas where sugestao = p_id and pessoa = eu;
    delete from rz_apoios where sugestao = p_id and pessoa = eu;
    if s.autor = eu and not exists (select 1 from rz_apoios where sugestao = p_id) then -- quem sugeriu desistiu e ninguém mais apoiou
      delete from rz_sugestoes where id = p_id;
    end if;
    return;
  end if;
  if exists (select 1 from rz_apoios where sugestao = p_id and pessoa = eu) then return; end if;
  if (select count(*) from rz_apoios a join rz_sugestoes x on x.id = a.sugestao
      where a.pessoa = eu and x.ano = s.ano and x.categoria = s.categoria and not x.fora
        and not exists (select 1 from rz_indicados i where i.ano = x.ano and i.categoria = x.categoria and i.indicado = 'x-' || x.chave)) >= 4 then
    raise exception 'Você já usou seus 4 votos aqui. Tire um para votar em outro.';
  end if;
  insert into rz_apoios values (s.ano, p_id, eu);
end $$;

-- juntar duas sugestões leva também quem marcou como vencedor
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
    update rz_escolhas set sugestao = o where sugestao = p_id;
    insert into rz_votos (ano, pessoa, categoria, indicado)
      select e.ano, e.pessoa, e.categoria, i.indicado from rz_escolhas e join rz_indicados i on i.ano = e.ano and i.categoria = e.categoria and i.indicado = 'x-' || k
      where e.sugestao = o on conflict do nothing;
    delete from rz_sugestoes where id = p_id;
  end if;
end $$;

-- voltar para os indicados apaga os votos da votação, mas a marca de vencedor das sugestões continua valendo
create or replace function public.rz_voltar(p_ano int, p_zerar boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_zerar then raise exception 'Recomeçar do zero foi desligado: o evento está valendo.'; end if;
  perform rz_exige(p_ano, case when p_zerar then array['indicados','votacao','encerrada'] else array['votacao','encerrada'] end);
  insert into ev_lixeira (evento, ano, dados) values ('rz', p_ano, jsonb_build_object(
    'votos', (select jsonb_agg(v) from rz_votos v where ano = p_ano),
    'vencedores', (select jsonb_agg(v) from rz_vencedores v where ano = p_ano)) || case when p_zerar then jsonb_build_object(
    'sugestoes', (select jsonb_agg(v) from rz_sugestoes v where ano = p_ano),
    'apoios', (select jsonb_agg(v) from rz_apoios v where ano = p_ano),
    'escolhas', (select jsonb_agg(v) from rz_escolhas v where ano = p_ano),
    'citacoes', (select jsonb_agg(v) from rz_citacoes v where ano = p_ano)) else '{}' end);
  delete from rz_vencedores where ano = p_ano;
  delete from rz_votos where ano = p_ano;
  if p_zerar then
    delete from rz_indicados i using rz_categorias c
      where i.ano = p_ano and c.ano = i.ano and c.id = i.categoria and c.modo = 'indicacao';
    delete from rz_sugestoes where ano = p_ano;
    delete from rz_citacoes where ano = p_ano;
  else
    insert into rz_votos (ano, pessoa, categoria, indicado)
      select e.ano, e.pessoa, e.categoria, i.indicado from rz_escolhas e join rz_sugestoes s on s.id = e.sugestao
      join rz_indicados i on i.ano = s.ano and i.categoria = s.categoria and i.indicado = 'x-' || s.chave
      where e.ano = p_ano on conflict do nothing;
  end if;
  update rz_edicoes set indicados_ate = null, votacao_aberta = true,
    votacao_ate = case when votacao_ate > now() then votacao_ate end where ano = p_ano;
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure::text a, p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace
           and p.proname in ('rz_ve_votos','rz_visao','rz_escolher','rz_leva_votos') loop
    execute 'revoke all on function ' || f.a || ' from public, anon, authenticated';
    if f.n <> 'rz_leva_votos' then execute 'grant execute on function ' || f.a || ' to authenticated'; end if;
  end loop;
end $$;
grant execute on function public.rz_ve_votos(), public.rz_visao(int), public.rz_eu() to anon;
update public.rz_categorias set descricao = 'Escolha até 4 filmes e marque o que deve vencer.' where ano = 2026 and id = 'melhor-filme' and descricao = 'Sugira um filme do ano e vote nos dos outros. Os aprovados viram indicados.';
update public.rz_categorias set descricao = 'Escolha até 4 atores e marque o que deve vencer.' where ano = 2026 and id = 'melhor-ator' and descricao = 'Sugira um ator do ano e vote nos dos outros. Os aprovados viram indicados.';
notify pgrst, 'reload schema';
select (select count(*) from public.rz_organizadores) donos, public.rz_ve_votos() is not null pronto;
