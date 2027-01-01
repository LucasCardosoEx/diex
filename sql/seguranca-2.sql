-- Ajustes de segurança (01/01/2027). Pode rodar de novo.
-- 1) ProvEx: nota e recado de uma prova ainda não corrigida ficam numa tabela que só o admin lê.
--    Antes ficavam na linha da própria pessoa, e dava para ver pelo navegador antes da correção sair.
create table if not exists public.qz_notas (
  user_id    uuid primary key references public.qz_tentativas (user_id) on delete cascade,
  notas      jsonb not null default '{}',
  comentario text check (char_length(comentario) <= 500)
);
alter table public.qz_notas enable row level security;
revoke all on public.qz_notas from public, anon, authenticated;
grant select on public.qz_notas to authenticated;
drop policy if exists "notas do admin" on public.qz_notas;
create policy "notas do admin" on public.qz_notas for select to authenticated using (public.eh_admin());

create or replace function public.qz_avaliar(p_user uuid, p_status text, p_comentario text) returns void
language plpgsql security definer set search_path = public as $$
declare c record; t qz_tentativas; ns jsonb; recado text := nullif(left(btrim(coalesce(p_comentario, '')), 500), '');
begin
  if not eh_admin() then raise exception '%', public.dx_zoeira(); end if;
  if p_status is null or p_status not in ('pendente', 'aprovado', 'reprovado') then raise exception 'Status inválido.'; end if;
  select * into t from qz_tentativas where user_id = p_user for update;
  if t.user_id is null then raise exception 'Essa prova não existe mais.'; end if;
  ns := coalesce(t.notas_disc, '{}') || coalesce((select notas from qz_notas where user_id = p_user), '{}');
  if p_status = 'pendente' then
    -- voltar para pendente esconde a nota e o recado de novo
    insert into qz_notas (user_id, notas, comentario) values (p_user, ns, recado)
    on conflict (user_id) do update set notas = excluded.notas, comentario = excluded.comentario;
    update qz_tentativas set status = 'pendente', comentario = null, notas_disc = '{}', acertos = null, total = null,
      nota = null, nota_max = null, avaliado_em = null, cargo_dado = false where user_id = p_user;
    return;
  end if;
  select * into c from qz_contar(t.respostas, ns);
  update qz_tentativas set status = p_status, comentario = recado, notas_disc = ns, acertos = c.acertos, total = c.total,
    nota = c.nota, nota_max = c.nota_max, avaliado_em = now(),
    cargo_dado = case when p_status = 'aprovado' then cargo_dado else false end
  where user_id = p_user;
  delete from qz_notas where user_id = p_user;
end $$;

create or replace function public.qz_dar_nota(p_user uuid, p_pergunta uuid, p_valor numeric) returns numeric
language plpgsql security definer set search_path = public as $$
declare q qz_perguntas; t qz_tentativas; v numeric(4,1); ns jsonb; c record;
begin
  if not eh_admin() then raise exception '%', public.dx_zoeira(); end if;
  select * into q from qz_perguntas where id = p_pergunta;
  if q.id is null or q.tipo <> 'discursiva' then raise exception 'Essa pergunta não é discursiva.'; end if;
  select * into t from qz_tentativas where user_id = p_user for update;
  if t.user_id is null then raise exception 'Essa prova não existe mais.'; end if;
  ns := coalesce(t.notas_disc, '{}') || coalesce((select notas from qz_notas where user_id = p_user), '{}');
  if p_valor is null then
    ns := ns - p_pergunta::text;
  else
    v := round(p_valor, 1);
    if v < 0 or v > q.pontos then raise exception 'A nota dessa pergunta vai de 0 a %.', replace(q.pontos::text, '.', ','); end if;
    ns := ns || jsonb_build_object(p_pergunta::text, v);
  end if;
  if t.status = 'pendente' then
    insert into qz_notas (user_id, notas) values (p_user, ns) on conflict (user_id) do update set notas = excluded.notas;
    return v;
  end if;
  select * into c from qz_contar(t.respostas, ns);
  update qz_tentativas set notas_disc = ns, acertos = c.acertos, total = c.total, nota = c.nota, nota_max = c.nota_max where user_id = p_user;
  return v;
end $$;

-- 2) conta criada sem o Discord não ganha perfil (e sem perfil não entra no Amigo Oculto)
drop policy if exists "cria proprio perfil" on public.perfis;
create policy "cria proprio perfil" on public.perfis for insert to authenticated
  with check (auth.uid() = id and public.qz_eh_discord());

notify pgrst, 'reload schema';
