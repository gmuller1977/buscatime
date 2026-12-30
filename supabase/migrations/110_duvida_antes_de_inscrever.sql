-- 110 — Tirar dúvida com o organizador ANTES de se inscrever (pedido do
-- Guilherme, 30/12/2026: "poderia ter a opção de falar com o organizador
-- antes de se inscrever, se o jogo está aberto para visitantes ou fechado
-- somente para o grupo").
--
-- Até aqui a conversa pelo site (090) só existia depois da inscrição (uma por
-- pedido de vaga) e o "Tirar dúvida" da página do jogo não fazia nada. Agora
-- quem tem conta e ficha abre uma conversa de dúvida, uma por jogo e conta,
-- sem pedir vaga: nada de inscrição, vaga, fila ou aviso de inscrição.
--
-- Por que tabela própria e não uma situação nova em pedidos_de_vaga: dezenas
-- de funções e gatilhos (vagas, espera, Grátis, avisos, inscritos) olham a
-- situação do pedido; uma dúvida lá dentro arriscaria contar vaga.
--
-- A tela da conversa é a mesma (/conversa/:id): `rede_conversa` e
-- `rede_mandar_mensagem` aceitam o id de um pedido OU de uma dúvida, e
-- `rede_conversas_do_jogo` lista as duas (situacao 'duvida'). Mensagem do
-- atleta avisa no celular dos administradores, como a da 090.
--
-- O WhatsApp do organizador não sai aqui: a dúvida é sempre pelo site.
--
-- Rodar uma vez no SQL Editor, depois da 109. Não muda dados.

create table if not exists public.duvidas_do_jogo (
  id        uuid primary key default gen_random_uuid(),
  event_id  uuid not null references public.events(id) on delete cascade,
  group_id  uuid not null references public.groups(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  criada_em timestamptz not null default now(),
  unique (event_id, user_id)
);
alter table public.duvidas_do_jogo enable row level security;

create table if not exists public.mensagens_da_duvida (
  id             uuid primary key default gen_random_uuid(),
  duvida_id      uuid not null references public.duvidas_do_jogo(id) on delete cascade,
  do_organizador boolean not null,
  autor          uuid,
  texto          text not null check (char_length(btrim(texto)) between 1 and 1000),
  criada_em      timestamptz not null default now(),
  lida_em        timestamptz
);
create index if not exists mensagens_da_duvida_duvida on public.mensagens_da_duvida (duvida_id, criada_em);
alter table public.mensagens_da_duvida enable row level security;

-- Sem política e sem grant para o app: só as funções abaixo
revoke all on public.duvidas_do_jogo from anon, authenticated;
revoke all on public.mensagens_da_duvida from anon, authenticated;
grant select, insert, update, delete on public.duvidas_do_jogo to service_role;
grant select, insert, update, delete on public.mensagens_da_duvida to service_role;

-- O jogo está no site e recebendo gente (as mesmas regras de rede_jogo)
create or replace function public.jogo_no_site_aberto(p_event uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.events e
      join public.jogos_na_rede r on r.event_id = e.id
      join public.groups g on g.id = e.group_id
     where e.id = p_event
       and r.aberto
       and not e.closed
       and coalesce(e.status, 'programado') = 'programado'
       and e.starts_at > now()
       and g.mode = 'amador'
       and public.grupo_liberado(g.id)
       and (public.jogo_premium(e.id) or public.grupo_atende_no_site(g.id)));
$$;
revoke execute on function public.jogo_no_site_aberto(uuid) from public, anon, authenticated;

-- Abre (ou devolve) a conversa de dúvida da conta neste jogo
create or replace function public.rede_abrir_duvida(p_event uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  gid uuid;
  d public.duvidas_do_jogo;
begin
  if uid is null then
    raise exception 'Entre com a sua conta para falar com o organizador';
  end if;
  select group_id into gid from public.events where id = p_event;
  if gid is null or not public.jogo_no_site_aberto(p_event) then
    raise exception 'Este jogo não está recebendo mensagens pelo site';
  end if;
  if public.e_admin_do_grupo(gid) then
    raise exception 'Você organiza este jogo';
  end if;
  if not exists (select 1 from public.atletas where user_id = uid) then
    raise exception 'Preencha a sua ficha de atleta antes de falar com o organizador';
  end if;

  select * into d from public.duvidas_do_jogo where event_id = p_event and user_id = uid;
  if d.id is null then
    insert into public.duvidas_do_jogo (event_id, group_id, user_id)
    values (p_event, gid, uid)
    on conflict (event_id, user_id) do nothing
    returning * into d;
    if d.id is null then
      select * into d from public.duvidas_do_jogo where event_id = p_event and user_id = uid;
    end if;
  end if;
  return jsonb_build_object('id', d.id);
end;
$$;
revoke execute on function public.rede_abrir_duvida(uuid) from public, anon;
grant  execute on function public.rede_abrir_duvida(uuid) to authenticated;

-- A dúvida da conta neste jogo, se houver (para o botão mostrar as não lidas)
create or replace function public.rede_minha_duvida(p_event uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
           'id', d.id,
           'mensagens', (select count(*) from public.mensagens_da_duvida m where m.duvida_id = d.id),
           'naoLidas', (select count(*) from public.mensagens_da_duvida m
                         where m.duvida_id = d.id and m.do_organizador and m.lida_em is null))
    from public.duvidas_do_jogo d
   where d.event_id = p_event and d.user_id = auth.uid();
$$;
revoke execute on function public.rede_minha_duvida(uuid) from public, anon;
grant  execute on function public.rede_minha_duvida(uuid) to authenticated;

-- ── A conversa: pedido (090) ou dúvida (110) ─────────────────

create or replace function public.rede_conversa(p_pedido uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p public.pedidos_de_vaga;
  d public.duvidas_do_jogo;
  lado text;
  outro text;
  res jsonb;
begin
  select * into p from public.pedidos_de_vaga where id = p_pedido;
  if p.id is null then
    select * into d from public.duvidas_do_jogo where id = p_pedido;
  end if;
  lado := case
    when p.id is not null then public.lado_no_pedido(p)
    when d.id is null or auth.uid() is null then null
    when d.user_id = auth.uid() then 'atleta'
    when public.e_admin_do_grupo(d.group_id) then 'organizador'
  end;
  if lado is null then
    raise exception 'Conversa não encontrada';
  end if;

  -- ── Dúvida antes da inscrição ──
  if d.id is not null then
    update public.mensagens_da_duvida
       set lida_em = now()
     where duvida_id = d.id and lida_em is null and do_organizador = (lado = 'atleta');

    if lado = 'organizador' then
      select coalesce(nullif(btrim(a.nome), ''), 'Atleta')
             || coalesce(' (' || nullif(btrim(a.apelido), '') || ')', '')
        into outro from public.atletas a where a.user_id = d.user_id;
    else
      select coalesce(nullif(btrim(g.admin_nome), ''),
                      (select pr.name from public.profiles pr where pr.id = g.owner_id), g.name)
        into outro from public.groups g where g.id = d.group_id;
    end if;

    select jsonb_build_object(
      'pedidoId', d.id,
      'jogoId', d.event_id,
      'lado', lado,
      'outro', coalesce(outro, case when lado = 'organizador' then 'Atleta' else 'Organizador' end),
      'grupo', g.name,
      'quando', e.starts_at,
      'local', e.location,
      'aberta', e.starts_at > now() - interval '1 day',
      'situacao', 'duvida',
      'duvida', true,
      'mensagens', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', m.id,
                 'minha', m.do_organizador = (lado = 'organizador'),
                 'texto', m.texto,
                 'criadaEm', m.criada_em,
                 'lidaEm', m.lida_em) order by m.criada_em)
          from public.mensagens_da_duvida m where m.duvida_id = d.id), '[]'::jsonb))
      into res
      from public.events e join public.groups g on g.id = e.group_id
     where e.id = d.event_id;
    return res;
  end if;

  -- ── Pedido (090, igual) ──
  update public.mensagens_do_pedido
     set lida_em = now()
   where pedido_id = p.id and lida_em is null and do_organizador = (lado = 'atleta');

  if lado = 'organizador' then
    select coalesce(nullif(btrim(a.nome), ''), 'Atleta')
           || coalesce(' (' || nullif(btrim(a.apelido), '') || ')', '')
      into outro from public.atletas a where a.user_id = p.user_id;
  else
    select coalesce(nullif(btrim(g.admin_nome), ''),
                    (select pr.name from public.profiles pr where pr.id = g.owner_id), g.name)
      into outro from public.groups g where g.id = p.group_id;
  end if;

  select jsonb_build_object(
    'pedidoId', p.id,
    'jogoId', p.event_id,
    'lado', lado,
    'outro', coalesce(outro, case when lado = 'organizador' then 'Atleta' else 'Organizador' end),
    'grupo', g.name,
    'quando', e.starts_at,
    'local', e.location,
    'aberta', p.situacao = 'contato' and e.starts_at > now() - interval '1 day',
    'situacao', p.situacao,
    'duvida', false,
    'mensagens', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', m.id,
               'minha', m.do_organizador = (lado = 'organizador'),
               'texto', m.texto,
               'criadaEm', m.criada_em,
               'lidaEm', m.lida_em) order by m.criada_em)
        from public.mensagens_do_pedido m where m.pedido_id = p.id), '[]'::jsonb))
    into res
    from public.events e join public.groups g on g.id = e.group_id
   where e.id = p.event_id;
  return res;
end;
$$;
revoke execute on function public.rede_conversa(uuid) from public, anon;
grant  execute on function public.rede_conversa(uuid) to authenticated;

create or replace function public.rede_mandar_mensagem(p_pedido uuid, p_texto text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p public.pedidos_de_vaga;
  d public.duvidas_do_jogo;
  e public.events;
  lado text;
  texto text := btrim(coalesce(p_texto, ''));
  quem text;
  grupo text;
  url text;
  agenda boolean;
begin
  select * into p from public.pedidos_de_vaga where id = p_pedido;
  if p.id is null then
    select * into d from public.duvidas_do_jogo where id = p_pedido;
  end if;
  lado := case
    when p.id is not null then public.lado_no_pedido(p)
    when d.id is null or auth.uid() is null then null
    when d.user_id = auth.uid() then 'atleta'
    when public.e_admin_do_grupo(d.group_id) then 'organizador'
  end;
  if lado is null then
    raise exception 'Conversa não encontrada';
  end if;
  select * into e from public.events where id = coalesce(p.event_id, d.event_id);
  if p.id is not null and p.situacao <> 'contato' then
    raise exception 'Esta inscrição foi cancelada: a conversa ficou só para ler';
  end if;
  if e.starts_at <= now() - interval '1 day' then
    raise exception 'O jogo já passou: a conversa ficou só para ler';
  end if;
  if char_length(texto) = 0 then
    raise exception 'Escreva a mensagem';
  end if;
  if char_length(texto) > 1000 then
    raise exception 'Mensagem longa demais (até 1000 letras)';
  end if;

  if d.id is not null then
    -- Freio contra abuso: 30 mensagens por hora de cada lado
    if (select count(*) from public.mensagens_da_duvida
         where duvida_id = d.id and do_organizador = (lado = 'organizador')
           and criada_em > now() - interval '1 hour') >= 30 then
      raise exception 'Muitas mensagens seguidas. Espere um pouco';
    end if;
    insert into public.mensagens_da_duvida (duvida_id, do_organizador, autor, texto)
    values (d.id, lado = 'organizador', auth.uid(), texto);
  else
    if (select count(*) from public.mensagens_do_pedido
         where pedido_id = p.id and do_organizador = (lado = 'organizador')
           and criada_em > now() - interval '1 hour') >= 30 then
      raise exception 'Muitas mensagens seguidas. Espere um pouco';
    end if;
    insert into public.mensagens_do_pedido (pedido_id, do_organizador, autor, texto)
    values (p.id, lado = 'organizador', auth.uid(), texto);
  end if;

  -- Aviso no celular dos administradores (082). Nunca derruba a mensagem
  if lado = 'atleta' then
    begin
      select coalesce(nullif(btrim(a.apelido), ''), split_part(btrim(a.nome), ' ', 1))
        into quem from public.atletas a where a.user_id = coalesce(p.user_id, d.user_id);
      select g.name, g.so_agenda into grupo, agenda from public.groups g where g.id = e.group_id;
      if d.id is not null and agenda then
        -- Agenda do site: abre a conversa no site e volta ao jogo
        url := '/#/conversa/' || d.id || '?volta=/j/' || e.id;
      else
        url := '/#/pedido/' || e.id || '?g=' || e.group_id || '&conversa=' || coalesce(p.id, d.id);
      end if;
      perform public.avisar_admins_em(e.group_id, e.id,
        case when d.id is not null then 'duvida-' || left(d.id::text, 8) else 'conversa-' || left(p.id::text, 8) end,
        coalesce(quem, 'Alguém') || case when d.id is not null then ' tem uma dúvida · ' else ' · ' end || coalesce(grupo, 'BuscaTime'),
        left(texto, 300),
        url);
    exception when others then
      raise warning 'aviso da conversa %: %', coalesce(p.id, d.id), sqlerrm;
    end;
  end if;

  return public.rede_conversa(coalesce(p.id, d.id));
end;
$$;
revoke execute on function public.rede_mandar_mensagem(uuid, text) from public, anon;
grant  execute on function public.rede_mandar_mensagem(uuid, text) to authenticated;

-- Administrador: as conversas de um jogo, de inscritos e de dúvidas
create or replace function public.rede_conversas_do_jogo(p_event uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(c order by c->>'ultimaEm' desc), '[]'::jsonb)
    from (
      select jsonb_build_object(
               'pedidoId', p.id,
               'nome', coalesce(nullif(btrim(a.apelido), ''), nullif(btrim(a.nome), ''), 'Atleta'),
               'nomeCompleto', a.nome,
               'situacao', p.situacao,
               'ultima', u.texto,
               'ultimaMinha', u.do_organizador,
               'ultimaEm', u.criada_em,
               'naoLidas', (select count(*) from public.mensagens_do_pedido mm
                             where mm.pedido_id = p.id and not mm.do_organizador and mm.lida_em is null)) c
        from public.pedidos_de_vaga p
        join public.events e on e.id = p.event_id
        left join public.atletas a on a.user_id = p.user_id
        cross join lateral (
          select m.texto, m.do_organizador, m.criada_em from public.mensagens_do_pedido m
           where m.pedido_id = p.id order by m.criada_em desc limit 1) u
       where p.event_id = p_event
         and public.e_admin_do_grupo(e.group_id)
      union all
      select jsonb_build_object(
               'pedidoId', d.id,
               'nome', coalesce(nullif(btrim(a.apelido), ''), nullif(btrim(a.nome), ''), 'Atleta'),
               'nomeCompleto', a.nome,
               'situacao', 'duvida',
               'ultima', u.texto,
               'ultimaMinha', u.do_organizador,
               'ultimaEm', u.criada_em,
               'naoLidas', (select count(*) from public.mensagens_da_duvida mm
                             where mm.duvida_id = d.id and not mm.do_organizador and mm.lida_em is null))
        from public.duvidas_do_jogo d
        left join public.atletas a on a.user_id = d.user_id
        cross join lateral (
          select m.texto, m.do_organizador, m.criada_em from public.mensagens_da_duvida m
           where m.duvida_id = d.id order by m.criada_em desc limit 1) u
       where d.event_id = p_event
         and public.e_admin_do_grupo(d.group_id)
    ) x;
$$;
revoke execute on function public.rede_conversas_do_jogo(uuid) from public, anon;
grant  execute on function public.rede_conversas_do_jogo(uuid) to authenticated;

notify pgrst, 'reload schema';
