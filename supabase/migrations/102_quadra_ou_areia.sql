-- ─────────────────────────────────────────────────────────────
-- 102 — Quadra ou areia no jogo (amador)
--
-- Rodar uma vez no SQL Editor, DEPOIS da 101. Não apaga dados: uma coluna
-- nova em events (vazia nos jogos que já existem) e salvar_jogos trocada.
--
-- Pedido do Guilherme (27/12/2026): o convite e a lista do jogo dizem se é
-- "Quadra" ou "Areia" e para quem é o valor. O valor já existia (064);
-- faltava onde guardar quadra/areia de todo jogo (antes só o jogo aberto no
-- site tinha, em jogos_na_rede.piso).
--
-- Sem esta migração o app funciona: a escolha fica só no aparelho.
-- ─────────────────────────────────────────────────────────────

alter table public.events
  add column if not exists piso text check (piso is null or piso in ('quadra', 'areia'));

-- Jogo que já está no site leva o "Onde" de lá (praia = areia)
update public.events e
   set piso = case when r.piso = 'praia' then 'areia' else 'quadra' end
  from public.jogos_na_rede r
 where r.event_id = e.id and e.piso is null and r.piso is not null;

-- Igual à da 064, com piso.
create or replace function public.salvar_jogos(p_group uuid, p_rows jsonb)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if not public.can_manage_group(p_group) then
    raise exception 'Sem permissão neste grupo';
  end if;
  insert into public.events as e
    (id, group_id, title, starts_at, location, slots, sport, status, closed, sorteio, cobra_diaria,
     competicao, promover_em, promovido_em, preferencia_permanente, convocados, motivo_cancelamento, convocacao_final,
     campeonato, adversario, pedir_confirmacao, descricao, avulso, valor_cents, piso, updated_at)
  select r.id, p_group, r.title, r.starts_at, r.location, r.slots,
         coalesce(r.sport, (select g.sport from public.groups g where g.id = p_group)),
         coalesce(r.status, 'programado'), coalesce(r.status, 'programado') <> 'programado',
         r.sorteio, coalesce(r.cobra_diaria, true), r.competicao,
         r.promover_em, r.promovido_em, coalesce(r.preferencia_permanente, false), r.convocados, r.motivo_cancelamento, r.convocacao_final,
         nullif(btrim(r.campeonato), ''), nullif(btrim(r.adversario), ''), r.pedir_confirmacao,
         nullif(left(btrim(r.descricao), 200), ''), coalesce(r.avulso, false), r.valor_cents,
         case when r.piso in ('quadra', 'areia') then r.piso end, r.updated_at
    from jsonb_to_recordset(p_rows) as r(
           id uuid, title text, starts_at timestamptz, location text, slots int,
           sport text, status text, sorteio jsonb, cobra_diaria boolean, competicao text,
           promover_em timestamptz, promovido_em timestamptz, preferencia_permanente boolean,
           convocados uuid[], motivo_cancelamento text, convocacao_final jsonb,
           campeonato text, adversario text, pedir_confirmacao boolean, descricao text, avulso boolean, valor_cents int, piso text, updated_at timestamptz)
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
    piso                   = excluded.piso,
    updated_at             = excluded.updated_at
  where e.group_id = p_group
    and e.updated_at < excluded.updated_at;
end;
$$;
revoke execute on function public.salvar_jogos(uuid, jsonb) from public, anon;
grant  execute on function public.salvar_jogos(uuid, jsonb) to authenticated;
