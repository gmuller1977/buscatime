-- 111 — Nomes de quem joga: Mensalista, Membro e Visitante (Guilherme,
-- 30/12/2026, no cartão "Como chamar quem joga sem ser mensalista?").
-- Membro é quem está no grupo e paga por jogo; Visitante vem do site.
-- Só o nome muda: no banco o tipo continua 'convidado' (players.kind,
-- events.cobra_de = 'convidados'), e cobrança, fila e regras são as mesmas.
--
-- Aqui só os textos que o BANCO escreve (avisos no celular e erros dos links).
-- Remendo por pg_get_functiondef em toda função do schema public que tiver as
-- frases antigas, sem depender da quebra de linha (produção tem \r\n).
--
-- Rodar uma vez no SQL Editor, depois da 110. Pode rodar de novo: sem as
-- frases antigas, não faz nada.

do $$
declare
  f record;
  src text;
  novo text;
  trocas text[][] := array[
    array['A lista de convidados deste jogo está cheia', 'A lista de membros deste jogo está cheia'],
    array['abriu para convidados', 'abriu para membros e visitantes'],
    array['Abriu para convidados', 'Abriu para membros e visitantes'],
    array[' convidado subiu', ' membro ou visitante subiu'],
    array[' convidados subiram', ' membros e visitantes subiram'],
    array['sua vaga abre para convidados', 'sua vaga abre para membros e visitantes']
  ];
  i int;
  quantas int := 0;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and (p.prosrc like '%A lista de convidados deste jogo%'
         or p.prosrc ilike '%abriu para convidados%'
         or p.prosrc like '% convidado subiu%'
         or p.prosrc like '% convidados subiram%'
         or p.prosrc like '%sua vaga abre para convidados%')
  loop
    src := pg_get_functiondef(f.oid);
    novo := src;
    for i in 1 .. array_length(trocas, 1) loop
      novo := replace(novo, trocas[i][1], trocas[i][2]);
    end loop;
    if novo <> src then
      execute novo;
      quantas := quantas + 1;
    end if;
  end loop;
  raise notice '111: % funções com o texto novo', quantas;
end $$;

notify pgrst, 'reload schema';
