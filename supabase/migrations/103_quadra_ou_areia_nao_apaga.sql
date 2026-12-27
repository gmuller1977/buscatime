-- ─────────────────────────────────────────────────────────────
-- 103 — Quadra/areia vazio não apaga o que já está gravado
--
-- Rodar uma vez no SQL Editor, DEPOIS da 102. Não apaga dados.
--
-- Bug de 27/12/2026: o jogo de areia do Guilherme apareceu sem "Areia" no
-- celular. Um aparelho com versão antiga do app (ou um jogo editado antes de
-- a 102 rodar) manda o jogo sem piso, e a 102 gravava esse vazio por cima.
-- Agora o vazio mantém o que já estava; trocar Quadra por Areia continua.
-- ─────────────────────────────────────────────────────────────

-- Jogos que estão no site e ficaram sem piso pegam o "Onde" de lá de novo
update public.events e
   set piso = case when r.piso = 'praia' then 'areia' else 'quadra' end
  from public.jogos_na_rede r
 where r.event_id = e.id and e.piso is null and r.piso is not null;

do $$
declare
  def text;
begin
  select pg_get_functiondef('public.salvar_jogos(uuid, jsonb)'::regprocedure) into def;
  if position('piso                   = excluded.piso,' in def) = 0 then
    raise exception 'salvar_jogos não é a da 102: rode a 102 antes';
  end if;
  execute replace(def,
    'piso                   = excluded.piso,',
    'piso                   = coalesce(excluded.piso, e.piso),');
end $$;

revoke execute on function public.salvar_jogos(uuid, jsonb) from public, anon;
grant  execute on function public.salvar_jogos(uuid, jsonb) to authenticated;
