-- Amigo Oculto: só abre a próxima edição, nunca um ano que já passou. Pode rodar de novo.
create or replace function public.ao_criar_edicao(p_ano int, p_prazo date) returns void
language plpgsql security definer set search_path = public as $$
declare ultima int;
begin
  if not eh_admin() then raise exception 'Só o admin.'; end if;
  if exists (select 1 from ao_edicoes where fase <> 'encerrado') then
    raise exception 'Já existe uma edição em andamento.';
  end if;
  select greatest((select max(ano) from ao_edicoes), (select max(ano) from ao_historico)) into ultima;
  if p_ano is null or p_ano <= coalesce(ultima, 0) then
    raise exception 'A última edição foi a de %. Só dá para abrir a próxima.', ultima;
  end if;
  if p_ano > extract(year from now())::int + 1 then raise exception 'Esse ano ainda está longe.'; end if;
  if p_prazo is null or p_prazo < make_date(p_ano, 1, 1) or p_prazo < current_date then raise exception 'Prazo inválido.'; end if;
  insert into ao_edicoes (ano, prazo) values (p_ano, p_prazo);
exception when unique_violation then
  raise exception 'A edição % já existe.', p_ano;
end $$;
notify pgrst, 'reload schema';
