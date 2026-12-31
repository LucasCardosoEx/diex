-- DiEx Awards: as mensagens do bot do site antigo, agora por edição e com links do site novo.
-- Não liga nada. As tarefas com hora marcada só rodam com o bot ligado (o switch cuida disso). Pode rodar de novo.
alter table aw_bot.ajustes add column if not exists evento_em timestamptz; -- começo do TGA
update aw_bot.ajustes set site = 'https://lucascardosoex.github.io/diex/awards/' where site = '';
create table if not exists aw_bot.enviados (chave text primary key, em timestamptz not null default now());
create table if not exists aw_bot.contador_pendente (item bigint primary key, de int not null, para int not null, em timestamptz not null default now());
alter table aw_bot.enviados enable row level security;
alter table aw_bot.contador_pendente enable row level security;

-- ---------- pecinhas ----------
create or replace function aw_bot.primeira(p_chave text) returns boolean
language plpgsql security definer set search_path = public as $$
begin insert into aw_bot.enviados (chave) values (p_chave) on conflict do nothing; return found; end $$;
create or replace function aw_bot.link(p_tela text) returns text
language sql stable security definer set search_path = public as $$ select site || '#/' || p_tela from aw_bot.ajustes where id = 1 $$;
create or replace function aw_bot.hora(p timestamptz) returns text
language sql stable set search_path = public as $$
  select to_char(p at time zone 'America/Sao_Paulo', 'FMHH24') || 'h' ||
    case when extract(minute from p at time zone 'America/Sao_Paulo') = 0 then '' else to_char(p at time zone 'America/Sao_Paulo', 'MI') end $$;
create or replace function aw_bot.atual() returns int
language sql stable security definer set search_path = public as $$ select max(ano) from aw_edicoes where not fechada $$;

create or replace function aw_bot.enviar(corpo jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare a aw_bot.ajustes; u text;
begin
  select * into a from aw_bot.ajustes where id = 1;
  if corpo is null or not coalesce(a.ligado, false) then return; end if;
  u := aw_bot.webhook();
  if u is null then return; end if;
  perform net.http_post(url := u, body := corpo || jsonb_build_object(
    'username', 'DiEx Awards', 'avatar_url', 'https://lucascardosoex.github.io/diex/img/icone-180.png',
    'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb))); -- nunca marca ninguém
end $$;
create or replace function aw_bot.embed(p_titulo text, p_texto text, p_cor int, p_tela text, p_mais jsonb default '{}') returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('embeds', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
    'title', left(p_titulo, 250), 'description', left(p_texto, 3900), 'color', p_cor, 'url', aw_bot.link(p_tela)) || p_mais))) $$;
create or replace function aw_bot.com_autor(msg jsonb, p uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q record;
begin
  select nick, avatar into q from dx_pessoas where id = p;
  if msg is null or q.nick is null then return msg; end if;
  return jsonb_set(msg, '{embeds,0,author}', jsonb_strip_nulls(jsonb_build_object('name', left(q.nick, 100),
    'icon_url', case when q.avatar like 'https://cdn.discordapp.com/%' then q.avatar end)));
end $$;

-- ---------- vencedores ----------
create or replace function aw_bot.msg_vencedor(p_ano int, cat text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ind text; nome_cat text; f aw_fichas; total int; n int; quem text; mais text; placar text; saiu int; cats int;
begin
  select indicado into ind from aw_vencedores where ano = p_ano and categoria = cat;
  if ind is null then return null; end if;
  select nome into nome_cat from aw_categorias where ano = p_ano and id = cat;
  select * into f from aw_fichas where id = ind;
  select count(*) into total from aw_votos where ano = p_ano and categoria = cat;
  select count(*), string_agg(p.nick, ', ' order by lower(p.nick)) into n, quem
    from aw_votos v join dx_pessoas p on p.id = v.pessoa where v.ano = p_ano and v.categoria = cat and v.indicado = ind;
  select string_agg(format('%s (%s %s)', coalesce(i.titulo, x.indicado), x.n, case when x.n = 1 then 'voto' else 'votos' end), ' · ') into mais
    from (select indicado, count(*) n, rank() over (order by count(*) desc) r from aw_votos where ano = p_ano and categoria = cat group by indicado) x
    left join aw_fichas i on i.id = x.indicado where x.r = 1;
  with pts as (select p.id, p.nick, count(*) n from aw_votos v
      join aw_vencedores w on w.ano = v.ano and w.categoria = v.categoria and w.indicado = v.indicado
      join dx_pessoas p on p.id = v.pessoa where v.ano = p_ano group by p.id, p.nick),
  r as (select nick, pts.n, dense_rank() over (order by pts.n desc) pos from pts)
  select string_agg(format('%s %s: %s', case pos when 1 then '🥇' when 2 then '🥈' else '🥉' end, nick, r.n), E'\n' order by pos, lower(nick))
    into placar from r where pos <= 3;
  select count(*) into saiu from aw_vencedores where ano = p_ano;
  select count(*) into cats from aw_categorias where ano = p_ano;
  return aw_bot.embed('🏆 ' || coalesce(nome_cat, cat) || ': ' || coalesce(f.titulo, ind),
    case when total > 0 and n = 0 then '😱 **ZEBRA!** Ninguém do DiEx apostou nisso.' else 'O vencedor da categoria saiu!' end,
    15250508, 'resultados/' || p_ano, jsonb_strip_nulls(jsonb_build_object(
      'thumbnail', case when coalesce(f.imagem, '') <> '' then jsonb_build_object('url',
        case when f.imagem like 'up/%' then 'https://rydvehgbtjnfbrxffamu.supabase.co/storage/v1/object/public/aw-imagens/' || f.imagem
             else 'https://lucascardosoex.github.io/diex/img/awards/' || f.imagem end) end,
      'fields', jsonb_build_array(
        jsonb_build_object('name', format('✅ Acertaram (%s/%s)', n, total), 'value', left(coalesce(quem, 'Ninguém acertou 😬'), 1000), 'inline', true),
        jsonb_build_object('name', '🗳️ Mais votado no DiEx', 'value', left(coalesce(mais, 'Ninguém votou'), 1000), 'inline', true),
        jsonb_build_object('name', '📊 Placar de acertos', 'value', left(coalesce(placar, 'Ninguém pontuou ainda'), 1000), 'inline', true),
        jsonb_build_object('name', 'Categorias', 'value', format('%s de %s anunciadas', saiu, cats), 'inline', true)))));
end $$;
create or replace function aw_bot.msg_resumo(p_ano int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare podio text; pior record; g record; quem text;
begin
  with pts as (select p.id, p.nick, count(w.categoria) n from aw_votos v join dx_pessoas p on p.id = v.pessoa
      left join aw_vencedores w on w.ano = v.ano and w.categoria = v.categoria and w.indicado = v.indicado where v.ano = p_ano group by p.id, p.nick),
  r as (select nick, pts.n, dense_rank() over (order by pts.n desc) pos from pts)
  select string_agg(format('%s **%s**: %s %s', case pos when 1 then '🥇' when 2 then '🥈' else '🥉' end, nick, r.n, case when r.n = 1 then 'acerto' else 'acertos' end), E'\n' order by pos, lower(nick))
    into podio from r where pos <= 3;
  select c.nome, x.a, x.t into pior from (select v.categoria, count(*) t, count(*) filter (where v.indicado = w.indicado) a
      from aw_votos v join aw_vencedores w on w.ano = v.ano and w.categoria = v.categoria where v.ano = p_ano group by v.categoria) x
    join aw_categorias c on c.ano = p_ano and c.id = x.categoria order by x.a::numeric / x.t, x.t desc, c.ordem limit 1;
  select c.id, c.nome, w.indicado, f.titulo into g from aw_categorias c join aw_vencedores w on w.ano = c.ano and w.categoria = c.id
    left join aw_fichas f on f.id = w.indicado where c.ano = p_ano order by c.ordem limit 1;
  select string_agg(p.nick, ', ' order by lower(p.nick)) into quem from aw_votos v join dx_pessoas p on p.id = v.pessoa
    where v.ano = p_ano and v.categoria = g.id and v.indicado = g.indicado;
  return aw_bot.embed('🏁 Fim do DiEx Awards ' || p_ano || '!', 'Todas as categorias foram anunciadas. Obrigado por votar!', 15250508, 'resultados/' || p_ano,
    jsonb_build_object('fields', jsonb_build_array(
      jsonb_build_object('name', '🏆 Pódio de acertos', 'value', left(coalesce(podio, 'Ninguém votou'), 1000), 'inline', false),
      jsonb_build_object('name', left(format('🎮 Acertaram %s (%s)', g.nome, coalesce(g.titulo, g.indicado)), 250), 'value', left(coalesce(quem, 'Ninguém 😬'), 1000), 'inline', false),
      jsonb_build_object('name', '🤡 Onde o DiEx mais errou', 'value', case when pior.nome is null then 'Sem votos' else format('%s: só %s de %s acertaram', pior.nome, pior.a, pior.t) end, 'inline', false))));
end $$;

-- ---------- BingEx ----------
create or replace function aw_bot.linhas() returns table (idx int, nome text, casas int[])
language sql immutable set search_path = public as $$
  select r, 'Linha ' || (r + 1), array[r*5, r*5+1, r*5+2, r*5+3, r*5+4] from generate_series(0, 4) r
  union all select 5 + c, 'Coluna ' || (c + 1), array[c, c+5, c+10, c+15, c+20] from generate_series(0, 4) c
  union all select 10, 'Diagonal ↘', array[0, 6, 12, 18, 24]
  union all select 11, 'Diagonal ↙', array[4, 8, 12, 16, 20] $$;
create or replace function aw_bot.msg_bingo(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b aw_bingo; quem text; marc int; es jsonb := '[]'; l record; itens text; nl int; nova boolean := false; url text;
begin
  select * into b from aw_bingo where id = p_id;
  if b.id is null or not b.marcada or b.status <> 'aprovada' then return null; end if;
  url := aw_bot.link('bingex/' || b.ano);
  select nick into quem from dx_pessoas where id = b.autor;
  select count(*) into marc from aw_bingo where ano = b.ano and status = 'aprovada' and marcada;
  if aw_bot.primeira('bingo-casa-' || b.id) then
    nova := true;
    es := es || jsonb_build_array(jsonb_build_object('title', '🎯 BingEx: aconteceu!', 'url', url, 'color', 16732043, 'description',
      case when b.oculta then '**❓ Casa surpresa**' else '**' || b.texto || '**' || coalesce(E'\nsugerido por ' || quem, '') end
      || format(E'\n\n%s de 25 casas já aconteceram.', marc)));
  end if;
  for l in select x.* from aw_bot.linhas() x where b.posicao = any (x.casas)
      and (select count(*) from aw_bingo where ano = b.ano and status = 'aprovada' and marcada and posicao = any (x.casas)) = 5 order by x.idx loop
    continue when not aw_bot.primeira('bingo-linha-' || b.ano || '-' || l.idx);
    select string_agg(case when g.oculta then '❓' else g.texto end, ' · ' order by array_position(l.casas, g.posicao)) into itens
      from aw_bingo g where g.ano = b.ano and g.status = 'aprovada' and g.posicao = any (l.casas);
    es := es || jsonb_build_array(jsonb_build_object('title', '🎉 BINGO! ' || l.nome || ' fechada!', 'url', url, 'color', 15250508, 'description', left(itens, 3500)));
  end loop;
  if marc = 25 and aw_bot.primeira('bingo-cartela-' || b.ano) then
    es := es || jsonb_build_array(jsonb_build_object('title', '🏆 CARTELA COMPLETA! Aconteceu tudo!', 'url', url, 'color', 15250508, 'description', 'As 25 casas do BingEx aconteceram.'));
  end if;
  if jsonb_array_length(es) = 0 then return null; end if;
  select count(*) into nl from aw_bot.linhas() x where (select count(*) from aw_bingo where ano = b.ano and status = 'aprovada' and marcada and posicao = any (x.casas)) = 5;
  es := jsonb_set(es, array[(jsonb_array_length(es) - 1)::text, 'footer'], jsonb_build_object('text',
    format('BingEx · %s de 25 casas · %s', marc, case when nl = 1 then '1 linha fechada' else nl || ' linhas fechadas' end)));
  return case when nova and not b.oculta then aw_bot.com_autor(jsonb_build_object('embeds', es), b.autor) else jsonb_build_object('embeds', es) end;
end $$;
-- o contador junta os cliques seguidos e manda uma mensagem só
create or replace function aw_bot.contadores(espera interval default '8 seconds') returns void
language plpgsql security definer set search_path = public as $$
declare p record; b aw_bingo; t text := ''; um uuid; n int := 0; a int;
begin
  for p in delete from aw_bot.contador_pendente where em <= now() - espera returning * loop
    continue when p.para <= p.de; -- só avisa quando subiu
    select * into b from aw_bingo where id = p.item;
    continue when b.id is null or b.status <> 'aprovada' or b.contador < 1;
    t := t || format(E'🔁 **%s** %s (×%s)\n', case when b.oculta then '❓ Casa surpresa' else b.texto end, case when b.contador = 1 then 'aconteceu!' else 'aconteceu de novo!' end, b.contador);
    n := n + 1; a := b.ano; um := case when not b.oculta then b.autor end;
  end loop;
  if n > 0 then perform aw_bot.enviar(aw_bot.com_autor(aw_bot.embed('🔢 BingEx: contador', t, 16732043, 'bingex/' || a), case when n = 1 then um end)); end if;
end $$;

-- ---------- votação: lembretes, prazo e marcos ----------
create or replace function aw_bot.quem_falta(p_ano int, out cats int, out gente int, out completos int, out faltam text)
language plpgsql stable security definer set search_path = public as $$
begin
  select count(*) into cats from aw_categorias where ano = p_ano;
  select count(*), count(*) filter (where n >= cats), string_agg(nick, ', ' order by lower(nick)) filter (where n < cats) into gente, completos, faltam
    from (select p.nick, count(v.categoria) n from dx_pessoas p left join aw_votos v on v.pessoa = p.id and v.ano = p_ano where p.visivel group by p.id, p.nick) x;
end $$;
create or replace function aw_bot.lembrete() returns void
language plpgsql security definer set search_path = public as $$
declare a int := aw_bot.atual(); e aw_edicoes; ev timestamptz; hoje date := (now() at time zone 'America/Sao_Paulo')::date; dias int; q record; titulo text; t text;
begin
  if a is null or aw_fase(a) <> 'votacao' then return; end if;
  select * into e from aw_edicoes where ano = a;
  select evento_em into ev from aw_bot.ajustes where id = 1;
  if (ev at time zone 'America/Sao_Paulo')::date < hoje then ev := null; end if; -- data que sobrou de outra edição
  if not aw_bot.primeira('lembrete-' || hoje) then return; end if;
  dias := (coalesce(ev, e.votacao_ate) at time zone 'America/Sao_Paulo')::date - hoje;
  titulo := case when dias is null then '🗳️ A votação do DiEx Awards está aberta!'
    when ev is not null then case dias when 0 then '🎮 Hoje é dia de The Game Awards!' when 1 then '⏳ Falta 1 dia para o The Game Awards!' else format('⏳ Faltam %s dias para o The Game Awards!', dias) end
    else case dias when 0 then '⏳ A votação fecha hoje!' when 1 then '⏳ Falta 1 dia para a votação fechar!' else format('⏳ Faltam %s dias para a votação fechar!', dias) end end;
  select * into q from aw_bot.quem_falta(a);
  t := case when e.votacao_ate is not null then format('A votação do DiEx fecha **%s às %s**.', to_char(e.votacao_ate at time zone 'America/Sao_Paulo', 'DD/MM'), aw_bot.hora(e.votacao_ate)) else 'A votação do DiEx está aberta.' end
    || format(' Já votaram em tudo: **%s de %s**.', q.completos, q.gente)
    || coalesce(E'\nAinda faltam categorias para: ' || left(q.faltam, 1500), '')
    || format(E'\n\n[Votar agora →](%s) · [Jogar o BingEx →](%s)', aw_bot.link('votacao/' || a), aw_bot.link('bingex/' || a));
  perform aw_bot.enviar(aw_bot.embed(titulo, t, 5793266, 'votacao/' || a));
end $$;
create or replace function aw_bot.conferir() returns void
language plpgsql security definer set search_path = public as $$
declare a int := aw_bot.atual(); f text; e aw_edicoes; ev timestamptz; q record; gente int; votos int;
begin
  perform aw_bot.contadores();
  if a is null then return; end if;
  f := aw_fase(a);
  select * into e from aw_edicoes where ano = a;
  select evento_em into ev from aw_bot.ajustes where id = 1;
  if f = 'encerrada' then
    if aw_bot.primeira('votacao-encerrada-' || a) then
      select * into q from aw_bot.quem_falta(a);
      select count(distinct pessoa), count(*) into gente, votos from aw_votos where ano = a;
      perform aw_bot.enviar(aw_bot.embed('🔒 Votação encerrada!', format(E'**%s %s** votaram (%s em todas as categorias), **%s votos** no total.\nAgora é torcer! 🍿\n\n[Ver os votos da galera →](%s)',
        gente, case when gente = 1 then 'pessoa' else 'pessoas' end, q.completos, votos, aw_bot.link('votacao/' || a)), 15548997, 'votacao/' || a));
    end if;
  else
    delete from aw_bot.enviados where chave = 'votacao-encerrada-' || a; -- se reabrir, avisa de novo quando fechar
  end if;
  if now() >= ev and now() < ev + interval '1 hour' and aw_bot.primeira('show-comecou-' || a) then
    perform aw_bot.enviar(aw_bot.embed('🔴 Começou o The Game Awards!', format(E'Bora pra call assistir junto!\n\n[Abrir a cartela do BingEx →](%s) · [Resultados →](%s)',
      aw_bot.link('bingex/' || a), aw_bot.link('resultados/' || a)), 15548997, 'bingex/' || a));
  end if;
  if f <> 'votacao' then return; end if;
  if e.votacao_ate - now() between interval '30 minutes' and interval '60 minutes' and aw_bot.primeira('ultima-hora-' || a || '-' || e.votacao_ate) then
    perform aw_bot.enviar(aw_bot.embed('🚨 Última hora de votação!', format('A votação fecha às **%s**%s. Quem ainda não votou, corre!', aw_bot.hora(e.votacao_ate),
      case when ev > e.votacao_ate and ev < e.votacao_ate + interval '12 hours' then format(' e o show começa às **%s**', aw_bot.hora(ev)) else '' end)
      || format(E'\n\n[Votar agora →](%s)', aw_bot.link('votacao/' || a)), 15548997, 'votacao/' || a));
  end if;
  select * into q from aw_bot.quem_falta(a);
  if q.cats = 0 then return; end if;
  if q.gente >= 4 and q.completos * 2 >= q.gente and aw_bot.primeira('marco-metade-' || a) and q.completos < q.gente then
    perform aw_bot.enviar(aw_bot.embed('📈 Metade da galera já votou em tudo!', format(E'**%s de %s** já completaram as %s categorias. Falta você?\n\n[Votar agora →](%s)',
      q.completos, q.gente, q.cats, aw_bot.link('votacao/' || a)), 5793266, 'votacao/' || a));
  end if;
  if q.gente >= 2 and q.completos = q.gente and aw_bot.primeira('marco-todos-' || a) then
    perform aw_bot.enviar(aw_bot.embed('🎉 Todo mundo já votou em tudo!', format('Os **%s** participantes completaram as %s categorias. Agora é esperar o show!', q.gente, q.cats), 15250508, 'votacao/' || a));
  end if;
end $$;

-- ---------- o que acontece na hora ----------
create or replace function aw_bot.ao_mudar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce((select ligado from aw_bot.ajustes where id = 1), false) then return null; end if;
  if tg_table_name = 'aw_vencedores' then
    if tg_op = 'UPDATE' and new.indicado = old.indicado then return null; end if;
    perform aw_bot.enviar(aw_bot.msg_vencedor(new.ano, new.categoria));
    -- última categoria anunciada: resumo final, uma vez por edição
    if not exists (select 1 from aw_categorias c where c.ano = new.ano and not exists (select 1 from aw_vencedores v where v.ano = c.ano and v.categoria = c.id))
       and aw_bot.primeira('resumo-final-' || new.ano) then
      perform aw_bot.enviar(aw_bot.msg_resumo(new.ano));
    end if;
  elsif tg_table_name = 'aw_bingo' then
    if new.marcada and not old.marcada then perform aw_bot.enviar(aw_bot.msg_bingo(new.id)); end if;
    if new.contador <> old.contador then
      insert into aw_bot.contador_pendente (item, de, para) values (new.id, old.contador, new.contador)
      on conflict (item) do update set para = excluded.para, em = now();
    end if;
  elsif tg_op = 'INSERT' then
    perform aw_bot.enviar(aw_bot.embed('🏆 ' || new.nome || ' está aberto!', 'A edição nova começou. Já dá para ver os indicados e mandar sugestões para o BingEx.', 15250508, 'votacao/' || new.ano));
  end if;
  return null;
exception when others then
  raise warning 'aw_bot: %', sqlerrm; -- o aviso nunca pode atrapalhar o site
  return null;
end $$;

-- ---------- painel ----------
create or replace function public.aw_bot_estado() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  return (select jsonb_build_object('ligado', ligado, 'webhook', aw_bot.webhook() is not null, 'evento', evento_em) from aw_bot.ajustes where id = 1);
end $$;
create or replace function public.aw_bot_evento(p_em timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  update aw_bot.ajustes set evento_em = p_em where id = 1;
  delete from aw_bot.enviados where chave = 'show-comecou-' || aw_bot.atual() and p_em > now();
end $$;
create or replace function public.aw_ligar_bot(p_ligado boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o admin pode fazer isso.'; end if;
  if p_ligado and aw_bot.webhook() is null then raise exception 'O bot ainda não tem o webhook do Discord.'; end if;
  if p_ligado and not (select ligado from aw_bot.ajustes where id = 1) then
    -- o que já aconteceu com ele desligado conta como avisado, para não sair tudo de uma vez
    delete from aw_bot.contador_pendente where true;
    perform aw_bot.conferir();
  end if;
  update aw_bot.ajustes set ligado = p_ligado where id = 1;
  perform cron.alter_job(jobid, active := p_ligado) from cron.job where jobname in ('aw-conferir', 'aw-lembrete');
end $$;
revoke all on function public.aw_bot_evento(timestamptz), public.aw_ligar_bot(boolean), public.aw_bot_estado() from public, anon;
grant execute on function public.aw_bot_evento(timestamptz), public.aw_ligar_bot(boolean), public.aw_bot_estado() to authenticated;
revoke all on all functions in schema aw_bot from public, anon, authenticated;
revoke all on all tables in schema aw_bot from public, anon, authenticated;

-- as duas tarefas nascem paradas, a não ser que o bot já esteja ligado
do $c$ declare l boolean := (select ligado from aw_bot.ajustes where id = 1); begin
  perform cron.schedule('aw-conferir', '* * * * *', 'select aw_bot.conferir()');
  perform cron.schedule('aw-lembrete', '0 15 * * *', 'select aw_bot.lembrete()');
  perform cron.alter_job(jobid, active := l) from cron.job where jobname in ('aw-conferir', 'aw-lembrete');
end $c$;
notify pgrst, 'reload schema';
