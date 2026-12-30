-- ─────────────────────────────────────────────────────────────
-- 106 — Término opcional no jogo dos grupos (amador)
--
-- Rodar uma vez no SQL Editor, DEPOIS da 105. Não apaga dados: uma coluna
-- nova em events (vazia nos jogos que já existem), salvar_jogos trocada e
-- dois gatilhos que levam o término ao site.
--
-- Pedido do Guilherme (30/12/2026, "Sim" a pôr no Novo jogo dos grupos o
-- mesmo "Termina às (opcional)" do site, da 105).
--   - events.duracao_min: minutos depois do início (vazio = sem término);
--   - salvar_jogos grava (igual à da 102 com o coalesce do piso da 103);
--   - o jogo do grupo aberto no site leva o término para
--     jogos_na_rede.duracao_min, que é o que o site mostra ("19h às 21h").
--
-- Sem esta migração o app funciona: o término fica só no aparelho.
-- ─────────────────────────────────────────────────────────────

alter table public.events
  add column if not exists duracao_min int check (duracao_min is null or duracao_min between 1 and 1440);

-- Igual à da 102/103, com duracao_min.
create or replace function public.salvar_jogos(p_group uuid, p_rows jsonb)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if not public.can_manage_group(p_group) then
    raise exception 'Sem permissão neste grupo';
  end if;
  insert into public.events as e
    (id, group_id, title, starts_at, location, slots, sport, status, closed, sorteio, cobra_diaria,
     competicao, promover_em, promovido_em, preferencia_permanente, convocados, motivo_cancelamento, convocacao_final,
     campeonato, adversario, pedir_confirmacao, descricao, avulso, valor_cents, piso, duracao_min, updated_at)
  select r.id, p_group, r.title, r.starts_at, r.location, r.slots,
         coalesce(r.sport, (select g.sport from public.groups g where g.id = p_group)),
         coalesce(r.status, 'programado'), coalesce(r.status, 'programado') <> 'programado',
         r.sorteio, coalesce(r.cobra_diaria, true), r.competicao,
         r.promover_em, r.promovido_em, coalesce(r.preferencia_permanente, false), r.convocados, r.motivo_cancelamento, r.convocacao_final,
         nullif(btrim(r.campeonato), ''), nullif(btrim(r.adversario), ''), r.pedir_confirmacao,
         nullif(left(btrim(r.descricao), 200), ''), coalesce(r.avulso, false), r.valor_cents,
         case when r.piso in ('quadra', 'areia') then r.piso end,
         case when r.duracao_min between 1 and 1440 then r.duracao_min end, r.updated_at
    from jsonb_to_recordset(p_rows) as r(
           id uuid, title text, starts_at timestamptz, location text, slots int,
           sport text, status text, sorteio jsonb, cobra_diaria boolean, competicao text,
           promover_em timestamptz, promovido_em timestamptz, preferencia_permanente boolean,
           convocados uuid[], motivo_cancelamento text, convocacao_final jsonb,
           campeonato text, adversario text, pedir_confirmacao boolean, descricao text, avulso boolean, valor_cents int, piso text, duracao_min int, updated_at timestamptz)
  on conflict (id) do update set
    title                  = excluded.title,
    starts_at              = excluded.starts_at,
    location               = excluded.location,
    slots                  = excluded.slots,
    sport                  = coalesce(excluded.sport, e.sport),
    status                 = excluded.status,
    closed                 = excluded.closed,
    sorteio                = excluded.sorteio,
    cobra_diaria           = excluded.cobra_diaria,
    competicao             = excluded.competicao,
    promover_em            = excluded.promover_em,
    promovido_em           = coalesce(e.promovido_em, excluded.promovido_em),
    preferencia_permanente = excluded.preferencia_permanente,
    convocados             = excluded.convocados,
    motivo_cancelamento    = excluded.motivo_cancelamento,
    convocacao_final       = excluded.convocacao_final,
    campeonato             = excluded.campeonato,
    adversario             = excluded.adversario,
    pedir_confirmacao      = excluded.pedir_confirmacao,
    descricao              = excluded.descricao,
    avulso                 = excluded.avulso,
    valor_cents            = excluded.valor_cents,
    piso                   = coalesce(excluded.piso, e.piso),
    duracao_min            = excluded.duracao_min,
    updated_at             = excluded.updated_at
  where e.group_id = p_group
    and e.updated_at < excluded.updated_at;
end;
$$;
revoke execute on function public.salvar_jogos(uuid, jsonb) from public, anon;
grant  execute on function public.salvar_jogos(uuid, jsonb) to authenticated;

-- ── O término do jogo do grupo vai para o site ───────────────
-- Só quando o término do evento MUDA: a agenda do site (091/105) grava o
-- término direto em jogos_na_rede e não mexe em events.duracao_min.
create or replace function public.termino_do_jogo_para_o_site()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.duracao_min is distinct from old.duracao_min then
    update public.jogos_na_rede set duracao_min = new.duracao_min where event_id = new.id;
  end if;
  return null;
end;
$$;
revoke execute on function public.termino_do_jogo_para_o_site() from public, anon, authenticated;

drop trigger if exists termino_do_jogo_para_o_site on public.events;
create trigger termino_do_jogo_para_o_site
  after insert or update of duracao_min on public.events
  for each row execute function public.termino_do_jogo_para_o_site();

-- O jogo aberto no site depois de salvo já nasce com o término do evento
create or replace function public.termino_ao_abrir_no_site()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.duracao_min is null then
    select e.duracao_min into new.duracao_min from public.events e where e.id = new.event_id;
  end if;
  return new;
end;
$$;
revoke execute on function public.termino_ao_abrir_no_site() from public, anon, authenticated;

drop trigger if exists termino_ao_abrir_no_site on public.jogos_na_rede;
create trigger termino_ao_abrir_no_site
  before insert on public.jogos_na_rede
  for each row execute function public.termino_ao_abrir_no_site();

notify pgrst, 'reload schema';
