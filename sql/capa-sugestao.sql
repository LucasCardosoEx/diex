-- Rezz Academy Awards: capa nas sugestões (filme, ator). Só acrescenta. Pode rodar de novo.
alter table public.rz_sugestoes add column if not exists imagem text not null default '' check (char_length(imagem) <= 200);

-- quem sugeriu põe a capa enquanto espera aprovação; quem organiza põe ou troca quando quiser
create or replace function public.rz_sug_imagem(p_id bigint, p_imagem text) returns void
language plpgsql security definer set search_path = public as $$
declare s rz_sugestoes; org boolean := rz_organiza(); dentro boolean;
begin
  select * into s from rz_sugestoes where id = p_id;
  if s.id is null then raise exception 'Essa sugestão não existe mais.'; end if;
  if rz_fase(s.ano) is distinct from 'indicados' then raise exception 'As sugestões já encerraram.'; end if;
  dentro := exists (select 1 from rz_indicados where ano = s.ano and categoria = s.categoria and indicado = 'x-' || s.chave);
  if not org and (s.autor is distinct from rz_eu() or dentro) then raise exception 'Só quem sugeriu ou quem organiza troca a capa.'; end if;
  if p_imagem !~ '^up/[A-Za-z0-9/_.-]{1,180}$' or (not org and p_imagem not like 'up/sug/' || auth.uid() || '/%') then raise exception 'Imagem inválida.'; end if;
  update rz_sugestoes set imagem = p_imagem where id = p_id;
  if dentro then update rz_fichas set imagem = p_imagem where id = 'x-' || s.chave; end if;
end $$;

-- aprovou: a capa da sugestão vai junto para o indicado
create or replace function public.rz_leva_capa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update rz_fichas f set imagem = s.imagem from rz_sugestoes s
    where f.id = new.indicado and f.imagem = '' and s.imagem <> ''
      and s.ano = new.ano and s.categoria = new.categoria and 'x-' || s.chave = new.indicado;
  return null;
end $$;
create or replace trigger rz_leva_capa after insert on public.rz_indicados for each row execute function public.rz_leva_capa();

-- cada membro só envia para a própria pasta, durante as sugestões, e até 40 imagens
create or replace function public.rz_pode_enviar() returns boolean
language sql stable security definer set search_path = public as $$
  select rz_eu() is not null and exists (select 1 from rz_edicoes where rz_fase(ano) = 'indicados')
    and (select count(*) from storage.objects where bucket_id = 'rz-imagens' and name like 'up/sug/' || auth.uid() || '/%') < 40;
$$;
do $$ begin
  create policy "rz membro envia capa" on storage.objects for insert to authenticated
    with check (bucket_id = 'rz-imagens' and name like 'up/sug/' || auth.uid() || '/%' and public.rz_pode_enviar());
exception when duplicate_object then null; end $$;
revoke all on function public.rz_sug_imagem(bigint, text), public.rz_pode_enviar(), public.rz_leva_capa() from public, anon, authenticated;
grant execute on function public.rz_sug_imagem(bigint, text), public.rz_pode_enviar() to authenticated;
notify pgrst, 'reload schema';
