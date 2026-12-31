-- 112 — Aprovar quem está na lista de espera do site (Guilherme, 31/12/2026:
-- "Consigo liberar manualmente jogadores da lista de espera?" / "Não tem
-- opção"). O "Aprovar" da 068 só valia para quem é do grupo; quem veio pelo
-- site esperava o fim da fase só de mensalistas e uma vaga sobrando.
--
-- Agora o organizador chama a pessoa da espera do site NA HORA, fora da
-- ordem e mesmo na fase dos mensalistas: ela vai para "pagar" com o prazo do
-- jogo (sem valor, direto para "conferir"). Quando o Pix é confirmado, ela
-- entra na lista como APROVADA (attendance.aprovado, 068): tem vaga garantida
-- como o mensalista e, com o jogo cheio, o jogo ganha a vaga a mais. Ninguém
-- já confirmado sai.
--
-- Rodar uma vez no SQL Editor, depois da 111. Pode rodar de novo.

alter table public.pedidos_de_vaga
  add column if not exists chamado_a_mao_em timestamptz;

create or replace function public.rede_chamar_da_espera(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p public.pedidos_de_vaga; prazo int;
begin
  p := public.rede_pedido_do_organizador(p_id);
  if p.situacao <> 'espera' then
    raise exception 'Este pedido não está mais na lista de espera';
  end if;
  select prazo_min into prazo from public.jogos_na_rede where event_id = p.event_id;
  if p.valor_cents = 0 then
    update public.pedidos_de_vaga
       set situacao = 'conferir', pago_informado_em = now(), chamado_a_mao_em = now(), atualizado_em = now()
     where id = p.id;
  else
    update public.pedidos_de_vaga
       set situacao = 'pagar', pagar_ate = now() + make_interval(mins => coalesce(prazo, 60)),
           chamado_a_mao_em = now(), atualizado_em = now()
     where id = p.id;
  end if;
end;
$$;
revoke execute on function public.rede_chamar_da_espera(uuid) from public, anon;
grant  execute on function public.rede_chamar_da_espera(uuid) to authenticated;

-- Confirmado o Pix de quem foi chamado à mão: entra como aprovado e, se o
-- jogo passou das vagas com ele, ganha a vaga a mais
create or replace function public.pedido_aprovado_a_mao()
returns trigger language plpgsql security definer set search_path = public as $$
declare garantidos int; ev public.events;
begin
  if new.situacao <> 'confirmado' or old.situacao = 'confirmado'
     or new.chamado_a_mao_em is null or new.player_id is null then
    return null;
  end if;
  update public.attendance set aprovado = true
   where event_id = new.event_id and player_id = new.player_id and status = 'vou';
  select * into ev from public.events where id = new.event_id;
  if ev.slots is not null then
    select count(*) into garantidos
      from public.attendance a join public.players pl on pl.id = a.player_id
     where a.event_id = new.event_id and a.status = 'vou' and (pl.kind = 'mensalista' or a.aprovado);
    if garantidos > ev.slots then
      update public.events set slots = garantidos, updated_at = now() where id = new.event_id;
    end if;
  end if;
  return null;
end;
$$;
revoke execute on function public.pedido_aprovado_a_mao() from public, anon, authenticated;

drop trigger if exists pedido_aprovado_a_mao on public.pedidos_de_vaga;
create trigger pedido_aprovado_a_mao
  after update of situacao on public.pedidos_de_vaga
  for each row execute function public.pedido_aprovado_a_mao();
