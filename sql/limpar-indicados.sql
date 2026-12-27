-- Awards: tirar todos os indicados de uma edição (ou só de uma categoria).
-- Só funciona na etapa de escolha dos indicados. Pode rodar de novo.
create or replace function public.aw_limpar_indicados(p_ano int, p_categoria text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform aw_exige(p_ano, array['indicados']);
  delete from aw_indicados where ano = p_ano and (p_categoria is null or categoria = p_categoria);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.aw_limpar_indicados(int, text) from public, anon;
grant execute on function public.aw_limpar_indicados(int, text) to authenticated;
notify pgrst, 'reload schema';
