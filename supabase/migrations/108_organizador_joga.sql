-- 108 — O organizador da agenda escolhe se também joga
--
-- Guilherme, 29/12/2026: "às vezes o organizador não é atleta, então não
-- pode ser colocado automaticamente". Até aqui o dono da agenda do site
-- contava sempre como um de quem vai (099) e ocupava uma vaga (107).
--
--   - events.organizador_joga (nulo = sim, como antes);
--   - o formulário do jogo/evento da agenda tem "Eu também vou jogar";
--   - desligado, o organizador não conta em "quem vai", não ocupa vaga, não
--     aparece nas iniciais do site nem entre os jogadores do placar; na
--     lista de inscritos segue no alto, marcado "não joga".
--
-- Só a agenda do site. Roda depois da 107. Pode rodar de novo sem erro.

alter table public.events add column if not exists organizador_joga boolean;

-- ── Quantos vão no Grátis ────────────────────────────────────
create or replace function public.rede_vao_no_gratis(p_event uuid)
returns int language sql stable security definer set search_path = public as $$
  select (case when g.so_agenda and coalesce(e.organizador_joga, true) then 1 else 0 end)
       + (select count(*)::int from public.pedidos_de_vaga pv
           where pv.event_id = e.id and pv.situacao = 'contato'
             and pv.confirmado_em is not null and pv.user_id <> g.owner_id)
    from public.events e
    join public.groups g on g.id = e.group_id
   where e.id = p_event;
$$;
revoke execute on function public.rede_vao_no_gratis(uuid) from public, anon, authenticated;

-- ── Salvar o jogo da agenda com a escolha ────────────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_salvar_jogo_da_agenda(jsonb)'::regprocedure) into src;
  if src not like '%108: organizador joga%' then
    src := replace(src,
      '  -- 104: modalidade',
      '  -- 108: organizador joga (ausente = sim)
  update public.events
     set organizador_joga = case when p ? ''organizadorJoga''
                                 then coalesce((p->>''organizadorJoga'')::boolean, true) else true end
   where id = eid;

  -- 104: modalidade');
    if src not like '%108: organizador joga%' then
      raise exception 'rede_salvar_jogo_da_agenda mudou: a escolha não entrou.';
    end if;
    execute src;
  end if;
end $$;

-- ── A agenda devolve a escolha ───────────────────────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_minha_agenda()'::regprocedure) into src;
  if src not like '%''organizadorJoga''%' then
    src := replace(src, '''cheio'', public.rede_lotado_no_gratis(e.id),',
                        '''cheio'', public.rede_lotado_no_gratis(e.id),
               ''organizadorJoga'', coalesce(e.organizador_joga, true),');
    if src not like '%''organizadorJoga''%' then
      raise exception 'rede_minha_agenda mudou: a escolha não entrou (rode a 107 antes).';
    end if;
    execute src;
  end if;
end $$;

-- ── Iniciais no site: o organizador só se joga ───────────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_jogo_json(uuid)'::regprocedure) into src;
  if src not like '%organizador_joga%' then
    -- sem depender da quebra de linha (o banco pode ter \r\n)
    src := regexp_replace(src, 'where g\.so_agenda(\s)',
                          'where g.so_agenda and coalesce(e.organizador_joga, true)\1');
    if src not like '%organizador_joga%' then
      raise exception 'rede_jogo_json mudou: a escolha não entrou.';
    end if;
    execute src;
  end if;
end $$;

-- ── Inscritos: o organizador marcado se joga ou não ──────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_inscritos_do_jogo(uuid)'::regprocedure) into src;
  if src not like '%organizador_joga%' then
    src := replace(src, '''organizador'', true,',
                        '''organizador'', true,
           ''joga'', coalesce((select e.organizador_joga from public.events e where e.id = p_event), true),');
    if src not like '%organizador_joga%' then
      raise exception 'rede_inscritos_do_jogo mudou: a escolha não entrou.';
    end if;
    execute src;
  end if;
end $$;

-- ── Placar: o organizador só entra nos times se joga ─────────
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.rede_jogadores_do_jogo_da_agenda(uuid)'::regprocedure) into src;
  if src not like '%organizador_joga%' then
    -- sem depender da quebra de linha (o banco pode ter \r\n)
    src := replace(src, 'left join public.profiles pr on pr.id = auth.uid()',
                        'left join public.profiles pr on pr.id = auth.uid()
         where coalesce((select e.organizador_joga from public.events e where e.id = p_event), true)');
    if src not like '%organizador_joga%' then
      raise exception 'rede_jogadores_do_jogo_da_agenda mudou: a escolha não entrou.';
    end if;
    execute src;
  end if;
end $$;

notify pgrst, 'reload schema';
