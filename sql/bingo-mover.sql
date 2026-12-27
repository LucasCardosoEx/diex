-- BinGEx: mover uma sugestão; se a casa já tem dono, as duas trocam de lugar.
-- Só acrescenta. Pode rodar de novo.
create or replace function public.aw_bingo_mover(p_id bigint, p_status text, p_posicao int) returns void
language plpgsql security definer set search_path = public as $$
declare b aw_bingo; o aw_bingo;
begin
  select * into b from aw_bingo where id = p_id for update;
  perform aw_exige(b.ano, array['indicados','votacao','encerrada']);
  if p_status = 'aprovada' then
    if p_posicao is null then raise exception 'Escolha uma casa.'; end if;
    select * into o from aw_bingo where ano = b.ano and posicao = p_posicao and id <> p_id for update;
    -- libera a casa antes de ocupar
    if o.id is not null then update aw_bingo set status = 'recusada', posicao = null where id = o.id; end if;
  end if;
  update aw_bingo set status = p_status, posicao = case when p_status = 'aprovada' then p_posicao end,
    marcada = marcada and p_status = 'aprovada' where id = p_id;
  if o.id is not null then
    update aw_bingo set status = b.status, posicao = b.posicao, marcada = marcada and b.status = 'aprovada' where id = o.id;
  end if;
end $$;
revoke all on function public.aw_bingo_mover(bigint, text, int) from public, anon;
grant execute on function public.aw_bingo_mover(bigint, text, int) to authenticated;
notify pgrst, 'reload schema';
