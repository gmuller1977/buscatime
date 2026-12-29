-- 105 — Horário de término opcional (pedido do Guilherme, 29/12/2026:
-- "E precisa o horário de término opcional").
--
-- Publicar jogo/evento na agenda do site ganha "Termina às (opcional)".
-- O término mora em jogos_na_rede.duracao_min (minutos depois do início),
-- que já existia desde a 066, mas nascia sempre com 120 (ninguém escolhia):
-- o site mostrava "19h às 21h" para todo jogo, inventado.
--   - duracao_min passa a aceitar vazio (sem término) e nasce vazio;
--   - os 120 que vieram do padrão viram vazio (nenhuma tela gravava outro
--     valor até aqui, então todo 120 é o padrão, não escolha de alguém);
--   - aceita de 1 minuto a 24 horas (evento que passa da meia-noite);
--   - rede_salvar_jogo_da_agenda grava o término (p->>'duracaoMin');
--   - rede_minha_agenda devolve 'duracaoMin' para o Editar.
--
-- Roda depois da 104. Pode rodar de novo sem erro.

alter table public.jogos_na_rede alter column duracao_min drop not null;
alter table public.jogos_na_rede alter column duracao_min drop default;

do $$
declare c record;
begin
  for c in
    select k.conname as nome
      from pg_constraint k
      join pg_class t on t.oid = k.conrelid
      join pg_namespace n on n.oid = t.relnamespace
     where n.nspname = 'public' and t.relname = 'jogos_na_rede'
       and k.contype = 'c' and pg_get_constraintdef(k.oid) ~ '\mduracao_min\M'
  loop
    execute format('alter table public.jogos_na_rede drop constraint %I', c.nome);
  end loop;
end;
$$;
alter table public.jogos_na_rede add constraint jogos_na_rede_duracao_min_check
  check (duracao_min is null or duracao_min between 1 and 1440);

-- Só na primeira vez: o 120 do padrão antigo vira "sem término"
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname = 'public' and p.proname = 'rede_salvar_jogo_da_agenda'
                    and pg_get_functiondef(p.oid) like '%105: término%') then
    update public.jogos_na_rede set duracao_min = null where duracao_min = 120;
  end if;
end $$;

-- ── Salvar o término ─────────────────────────────────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_salvar_jogo_da_agenda(jsonb)'::regprocedure) into src;
  if src not like '%105: término%' then
    src := replace(src,
      'piso = excluded.piso, publico = excluded.publico, formato = excluded.formato, vagas = null;',
      'piso = excluded.piso, publico = excluded.publico, formato = excluded.formato, vagas = null;

  -- 105: término (minutos depois do início; vazio = sem término)
  update public.jogos_na_rede
     set duracao_min = case when coalesce(p->>''duracaoMin'', '''') ~ ''^\d+$''
                             and (p->>''duracaoMin'')::int between 1 and 1440
                            then (p->>''duracaoMin'')::int end
   where event_id = eid;');
    if src not like '%105: término%' then
      raise exception 'rede_salvar_jogo_da_agenda mudou: o trecho do término não entrou.';
    end if;
    execute src;
  end if;
end $$;

-- ── A agenda devolve o término (para o Editar) ───────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_minha_agenda()'::regprocedure) into src;
  if src not like '%''duracaoMin'', r.duracao_min%' then
    src := replace(src, '''modalidade'', e.modalidade,',
                        '''modalidade'', e.modalidade,
               ''duracaoMin'', r.duracao_min,');
    if src not like '%''duracaoMin'', r.duracao_min%' then
      raise exception 'rede_minha_agenda mudou: o término não entrou.';
    end if;
    execute src;
  end if;
end $$;

notify pgrst, 'reload schema';
