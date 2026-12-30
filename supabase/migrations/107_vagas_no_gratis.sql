-- 107 — Vagas no jogo da agenda do site, com lotação automática
--
-- Guilherme, 29/12/2026: "o lotou deveria ser automático após fechar as
-- vagas"; "quanto mais automático melhor". No Grátis o jogo não tinha
-- número de vagas: o site mostrava "Vagas abertas" e só o botão "Lotou"
-- (093) parava as inscrições.
--
--   - "Vagas (opcional)" no jogo da agenda (events.slots, que já existia);
--   - no Grátis, quem vai é o organizador da agenda e os inscritos que ele
--     confirmou (099). Chegando às vagas, o jogo LOTA sozinho: o site mostra
--     "Lotado" e não aceita inscrição nova; desconfirmar alguém ou aumentar
--     as vagas reabre sozinho;
--   - confirmar alguém além das vagas é recusado ("aumente as vagas");
--   - o "Lotou" manual (093) continua para o jogo sem vagas.
--
-- Jogos com plano não mudam. Roda depois da 106 (não mexe nas funções
-- dela). Pode rodar de novo sem erro.

-- ── Quantos vão no Grátis ────────────────────────────────────
create or replace function public.rede_vao_no_gratis(p_event uuid)
returns int language sql stable security definer set search_path = public as $$
  select (case when g.so_agenda then 1 else 0 end)
       + (select count(*)::int from public.pedidos_de_vaga pv
           where pv.event_id = e.id and pv.situacao = 'contato'
             and pv.confirmado_em is not null and pv.user_id <> g.owner_id)
    from public.events e
    join public.groups g on g.id = e.group_id
   where e.id = p_event;
$$;
revoke execute on function public.rede_vao_no_gratis(uuid) from public, anon, authenticated;

-- Jogo do Grátis com vagas e todas ocupadas
create or replace function public.rede_lotado_no_gratis(p_event uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select e.slots is not null
           and not public.jogo_premium(e.id)
           and public.rede_vao_no_gratis(e.id) >= e.slots
      from public.events e where e.id = p_event), false);
$$;
revoke execute on function public.rede_lotado_no_gratis(uuid) from public, anon, authenticated;

-- ── Vagas livres: no Grátis, vagas menos quem vai ────────────
create or replace function public.rede_livres(p_event uuid)
returns int language sql stable security definer set search_path = public as $$
  select case
    when not public.jogo_premium(e.id) then
      case when e.slots is null then 999
           else greatest(0, e.slots - public.rede_vao_no_gratis(e.id)) end
    else greatest(0, least(
           coalesce(r.vagas - u.usadas, 999),
           coalesce(e.slots - v.vao - u.reservados, r.vagas - u.usadas, 999)))
    end::int
    from public.events e
    join public.jogos_na_rede r on r.event_id = e.id
    cross join lateral (
      select count(*) filter (where public.rede_reservado(p))::int as reservados,
             count(*) filter (where public.rede_reservado(p) or p.situacao = 'confirmado')::int as usadas
        from public.pedidos_de_vaga p where p.event_id = e.id) u
    cross join lateral (
      select count(*)::int as vao from public.attendance a
       where a.event_id = e.id and a.status = 'vou') v
   where e.id = p_event;
$$;
revoke execute on function public.rede_livres(uuid) from public, anon, authenticated;

-- ── Inscrição nova no jogo lotado é recusada ─────────────────
create or replace function public.pedido_no_jogo_lotado()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.situacao = 'contato'
     and (exists (select 1 from public.events e where e.id = new.event_id and e.list_closed)
          or public.rede_lotado_no_gratis(new.event_id)) then
    raise exception 'Este jogo lotou: o organizador não está recebendo inscrições';
  end if;
  return new;
end;
$$;
revoke execute on function public.pedido_no_jogo_lotado() from public, anon, authenticated;

-- ── Confirmar além das vagas é recusado ──────────────────────
create or replace function public.rede_confirmar_inscrito(p_pedido uuid, p_confirmar boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  gid uuid := public.agenda_da_conta();
  pv  public.pedidos_de_vaga;
begin
  select * into pv from public.pedidos_de_vaga p
   where p.id = p_pedido and p.situacao = 'contato' and p.group_id = gid;
  if gid is null or pv.id is null then
    raise exception 'Inscrição não encontrada.';
  end if;
  -- 107: com as vagas todas confirmadas, não confirma mais ninguém
  if p_confirmar and pv.confirmado_em is null and public.rede_lotado_no_gratis(pv.event_id) then
    raise exception 'As vagas já estão todas confirmadas. Para confirmar mais alguém, aumente as vagas no Editar.';
  end if;
  update public.pedidos_de_vaga p
     set confirmado_em = case when p_confirmar then coalesce(p.confirmado_em, now()) else null end,
         atualizado_em = now()
   where p.id = pv.id;
end;
$$;
revoke execute on function public.rede_confirmar_inscrito(uuid, boolean) from public, anon;
grant  execute on function public.rede_confirmar_inscrito(uuid, boolean) to authenticated;

-- ── Salvar o jogo da agenda com as vagas ─────────────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_salvar_jogo_da_agenda(jsonb)'::regprocedure) into src;
  if src not like '%107: vagas%' then
    src := replace(src,
      '  -- 104: modalidade',
      '  -- 107: vagas (vazio = sem limite; conta o organizador)
  update public.events
     set slots = case when coalesce(p->>''vagas'', '''') ~ ''^\d+$''
                       and (p->>''vagas'')::int between 2 and 500
                      then (p->>''vagas'')::int end
   where id = eid;

  -- 104: modalidade');
    if src not like '%107: vagas%' then
      raise exception 'rede_salvar_jogo_da_agenda mudou: as vagas não entraram.';
    end if;
    execute src;
  end if;
end $$;

-- ── A agenda devolve as vagas e se lotou sozinho ─────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_minha_agenda()'::regprocedure) into src;
  if src not like '%''cheio'', public.rede_lotado_no_gratis(e.id)%' then
    src := replace(src, '''lotado'', coalesce(e.list_closed, false),',
                        '''lotado'', coalesce(e.list_closed, false),
               ''vagas'', e.slots,
               ''cheio'', public.rede_lotado_no_gratis(e.id),');
    if src not like '%''cheio'', public.rede_lotado_no_gratis(e.id)%' then
      raise exception 'rede_minha_agenda mudou: as vagas não entraram.';
    end if;
    execute src;
  end if;
end $$;

-- ── O site vê o jogo lotado ──────────────────────────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_jogo_json(uuid)'::regprocedure) into src;
  if src not like '%rede_lotado_no_gratis%' then
    src := replace(src, '''listaFechada'', coalesce(e.list_closed, false),',
                        '''listaFechada'', coalesce(e.list_closed, false) or public.rede_lotado_no_gratis(e.id),');
    if src not like '%rede_lotado_no_gratis%' then
      raise exception 'rede_jogo_json mudou: o lotado não entrou.';
    end if;
    execute src;
  end if;
end $$;

notify pgrst, 'reload schema';
