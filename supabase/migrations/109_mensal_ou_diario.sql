-- ─────────────────────────────────────────────────────────────
-- 109 — Jogo mensal ou diário, e quem paga o diário
--
-- Rodar uma vez no SQL Editor, DEPOIS da 108. Não apaga dados. Pode rodar de
-- novo sem erro.
--
-- Guilherme, 30/12/2026: o tipo do jogo amador passa a ser MENSAL (o app cria
-- os jogos daquele dia da semana até o fim do mês; só o convidado paga, porque
-- o mensalista já paga a mensalidade) ou DIÁRIO (um jogo só; o administrador
-- escolhe quem paga: todos, só mensalistas ou só convidados). "Sim" dele à
-- regra para não cobrar duas vezes.
--
--   - events.avulso continua sendo o "diário" (o nome da coluna ficou);
--   - events.cobra_de: quem paga o diário (nulo = todos, como o avulso de antes);
--   - salvar_jogos grava (igual à da 106, com cobra_de);
--   - o link do atleta (guest_group) e o site (rede_jogo_json) devolvem
--     "cobraDe", para dizerem quem paga.
--
-- O mesmo jogo nunca cobra duas vezes a mesma pessoa: a cobrança tem a chave
-- única (grupo, jogador, tipo, referência = jogo), desde a 017.
--
-- Sem esta migração o app funciona: quem paga fica só no aparelho.
-- ─────────────────────────────────────────────────────────────

alter table public.events
  add column if not exists cobra_de text
  check (cobra_de is null or cobra_de in ('todos', 'mensalistas', 'convidados'));

-- Igual à da 106, com cobra_de (só no diário).
create or replace function public.salvar_jogos(p_group uuid, p_rows jsonb)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if not public.can_manage_group(p_group) then
    raise exception 'Sem permissão neste grupo';
  end if;
  insert into public.events as e
    (id, group_id, title, starts_at, location, slots, sport, status, closed, sorteio, cobra_diaria,
     competicao, promover_em, promovido_em, preferencia_permanente, convocados, motivo_cancelamento, convocacao_final,
     campeonato, adversario, pedir_confirmacao, descricao, avulso, valor_cents, piso, duracao_min, cobra_de, updated_at)
  select r.id, p_group, r.title, r.starts_at, r.location, r.slots,
         coalesce(r.sport, (select g.sport from public.groups g where g.id = p_group)),
         coalesce(r.status, 'programado'), coalesce(r.status, 'programado') <> 'programado',
         r.sorteio, coalesce(r.cobra_diaria, true), r.competicao,
         r.promover_em, r.promovido_em, coalesce(r.preferencia_permanente, false), r.convocados, r.motivo_cancelamento, r.convocacao_final,
         nullif(btrim(r.campeonato), ''), nullif(btrim(r.adversario), ''), r.pedir_confirmacao,
         nullif(left(btrim(r.descricao), 200), ''), coalesce(r.avulso, false), r.valor_cents,
         case when r.piso in ('quadra', 'areia') then r.piso end,
         case when r.duracao_min between 1 and 1440 then r.duracao_min end,
         case when coalesce(r.avulso, false) and r.cobra_de in ('todos', 'mensalistas', 'convidados') then r.cobra_de end,
         r.updated_at
    from jsonb_to_recordset(p_rows) as r(
           id uuid, title text, starts_at timestamptz, location text, slots int,
           sport text, status text, sorteio jsonb, cobra_diaria boolean, competicao text,
           promover_em timestamptz, promovido_em timestamptz, preferencia_permanente boolean,
           convocados uuid[], motivo_cancelamento text, convocacao_final jsonb,
           campeonato text, adversario text, pedir_confirmacao boolean, descricao text, avulso boolean, valor_cents int, piso text, duracao_min int, cobra_de text, updated_at timestamptz)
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
    cobra_de               = excluded.cobra_de,
    updated_at             = excluded.updated_at
  where e.group_id = p_group
    and e.updated_at < excluded.updated_at;
end;
$$;
revoke execute on function public.salvar_jogos(uuid, jsonb) from public, anon;
grant  execute on function public.salvar_jogos(uuid, jsonb) to authenticated;

-- ── O link do atleta diz quem paga ───────────────────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.guest_group(text, uuid)'::regprocedure) into src;
  if src not like '%''cobraDe''%' then
    -- sem depender da quebra de linha (o banco pode ter \r\n)
    src := regexp_replace(src, '''avulso'',\s*ev\.avulso,', '''avulso'', ev.avulso, ''cobraDe'', ev.cobra_de,');
    if src not like '%''cobraDe''%' then
      raise exception 'guest_group mudou: quem paga não entrou.';
    end if;
    execute src;
  end if;
end $$;

-- ── O site diz quem paga ─────────────────────────────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_jogo_json(uuid)'::regprocedure) into src;
  if src not like '%''cobraDe''%' then
    src := regexp_replace(src, '''avulso'',\s*coalesce\(e\.avulso,\s*false\),',
                          '''avulso'', coalesce(e.avulso, false), ''cobraDe'', e.cobra_de,');
    if src not like '%''cobraDe''%' then
      raise exception 'rede_jogo_json mudou: quem paga não entrou.';
    end if;
    execute src;
  end if;
end $$;
