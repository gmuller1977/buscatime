-- 104 — Eventos de outras modalidades (pedido do Guilherme, 29/12/2026:
-- "Adicione uma opção 'novo evento' com opções abertas para poder cadastrar
-- eventos de outras modalidades além dos esportes já existentes. Por exemplo,
-- corrida, bike, futebol, caminhada, trilha etc.")
--
-- Na agenda do site, "Novo evento" publica um evento avulso de corrida, bike,
-- caminhada, trilha, futebol ou outra modalidade com o nome livre:
--   - groups.sport e events.sport aceitam 'corrida', 'bike', 'caminhada',
--     'trilha' e 'outro';
--   - events.modalidade (até 40 letras) guarda o nome da "Outra modalidade";
--   - jogos_na_rede.formato aceita 'livre' (evento não tem 6x6 nem dupla);
--   - rede_salvar_jogo_da_agenda grava a modalidade;
--   - rede_jogo_json e rede_minha_agenda devolvem 'modalidade'.
--
-- Roda depois da 103. Não apaga dados; pode rodar de novo sem erro.

-- ── Esporte do grupo e do jogo ───────────────────────────────
do $$
declare c record;
begin
  for c in
    select t.relname as tabela, k.conname as nome
      from pg_constraint k
      join pg_class t on t.oid = k.conrelid
      join pg_namespace n on n.oid = t.relnamespace
     where n.nspname = 'public'
       and t.relname in ('groups', 'events')
       and k.contype = 'c'
       and pg_get_constraintdef(k.oid) ~ '\msport\M'
  loop
    execute format('alter table public.%I drop constraint %I', c.tabela, c.nome);
  end loop;
end;
$$;

alter table public.groups add constraint groups_sport_check
  check (sport in ('futebol', 'volei', 'basquete', 'tenis', 'beach_tenis', 'padel',
                   'corrida', 'bike', 'caminhada', 'trilha', 'outro'));

alter table public.events add constraint events_sport_check
  check (sport is null or sport in ('futebol', 'volei', 'basquete', 'tenis', 'beach_tenis', 'padel',
                                    'corrida', 'bike', 'caminhada', 'trilha', 'outro'));

-- ── Nome livre da modalidade ─────────────────────────────────
alter table public.events add column if not exists modalidade text;
alter table public.events drop constraint if exists events_modalidade_check;
alter table public.events add constraint events_modalidade_check
  check (modalidade is null or char_length(modalidade) <= 40);

-- ── Formato "livre" no site ──────────────────────────────────
alter table public.jogos_na_rede drop constraint if exists jogos_na_rede_formato_check;
alter table public.jogos_na_rede add constraint jogos_na_rede_formato_check
  check (formato in ('6x6', '4x4', '2x2', 'simples', 'dupla', 'livre'));

-- ── Salvar o jogo da agenda com a modalidade ─────────────────
-- A função da 091 ganha, depois de gravar o evento, a modalidade (só na
-- "Outra"; nas demais o nome é o do esporte).
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_salvar_jogo_da_agenda(jsonb)'::regprocedure) into src;
  if src not like '%104: modalidade%' then
    src := replace(src,
      '  insert into public.jogos_na_rede (event_id,',
      '  -- 104: modalidade (nome livre da "Outra modalidade")
  update public.events
     set modalidade = case when esporte = ''outro''
                           then nullif(left(btrim(coalesce(p->>''modalidade'', '''')), 40), '''') end
   where id = eid;

  insert into public.jogos_na_rede (event_id,');
    execute src;
  end if;
end $$;

-- ── A agenda e o site devolvem a modalidade ──────────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_minha_agenda()'::regprocedure) into src;
  if src not like '%''modalidade'', e.modalidade%' then
    src := replace(src, '''esporte'', coalesce(e.sport, g.sport),',
                        '''esporte'', coalesce(e.sport, g.sport),
               ''modalidade'', e.modalidade,');
    execute src;
  end if;

  select pg_get_functiondef('public.rede_jogo_json(uuid)'::regprocedure) into src;
  if src not like '%''modalidade'', e.modalidade%' then
    src := replace(src, '''esporte'', coalesce(e.sport, g.sport, ''volei''),',
                        '''esporte'', coalesce(e.sport, g.sport, ''volei''),
    ''modalidade'', e.modalidade,');
    execute src;
  end if;
end $$;

notify pgrst, 'reload schema';
