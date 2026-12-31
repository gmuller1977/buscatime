import { lazy, Suspense, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { CalendarDays, CalendarPlus, ChevronRight, Clock, ListChecks, PlayCircle, Radio, Send, Shuffle } from 'lucide-react';
import { GrupoNoCabecalho } from '@/components/ui/TrocaDeGrupo';
import { Button } from '@/components/ui/Button';
import { SeloStatus } from '@/components/jogo/SeloStatus';
import { LocalComMapa } from '@/components/jogo/CampoLocal';
import { useAppStore } from '@/store/useAppStore';
import { useJogoStore } from '@/store/useJogoStore';
import { useMatchStore } from '@/store/useMatchStore';
import { useHydrated } from '@/store/useHydrated';
import { useSessaoSalva } from '@/lib/sessao';
import { horarioDoJogo, proximoJogo, statusDoJogo } from '@/lib/jogo';
import { faseNaTela } from '@/lib/promocao';
import { vagasDoJogo } from '@/lib/vagas';
import { cn } from '@/lib/utils';
import { useVindosDoSite } from '@/store/useVindosDoSite';
import { useGratis, useGratisNoJogo } from '@/store/usePlano';
import { PlanoVencidoDoGrupo } from '@/components/cloud/AvisoDoGratis';
import type { Jogo } from '@/types';

const LeitorDosPedidos = lazy(() =>
  import('@/components/cloud/PedidosDoSite').then((m) => ({ default: m.LeitorDosPedidos })),
);

/** Um número do painel, com a leitura embaixo; tocar leva à Confirmação */
function Numero({
  valor,
  rotulo,
  leitura,
  destaque,
  onClick,
}: {
  valor: number | string;
  rotulo: string;
  leitura: string;
  destaque?: 'atencao' | 'neutro';
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex min-h-24 flex-col items-start rounded-2xl border bg-ink-900 p-3 text-left active:bg-ink-800',
        destaque === 'atencao' ? 'border-amber-400/40' : 'border-ink-800',
      )}
    >
      <span className="flex items-baseline gap-1.5">
        <span className={cn('text-3xl font-bold', destaque === 'atencao' ? 'text-amber-200' : destaque === 'neutro' ? 'text-ink-300' : 'text-ink-50')}>
          {valor}
        </span>
        <span className="text-sm font-semibold text-ink-200">{rotulo}</span>
      </span>
      <span className="mt-1 text-xs leading-snug text-ink-400">{leitura}</span>
    </button>
  );
}


const dia = (j: Jogo) => {
  const t = new Date(`${j.date}T${j.time}`)
    .toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })
    .replace(',', '');
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/**
 * Resumo do grupo (Guilherme, 30/12/2026: "são muitos cliques para chegar na
 * lista, confirmação, aceite"; "tela de resumo, ao entrar no grupo"). Mostra
 * o próximo jogo com quem vai, a lista de espera e os pedidos do site com as
 * ações (aprovar, recebi o Pix) na própria tela. Só amador.
 */
export default function ResumoPage() {
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const pro = useAppStore((s) => s.mode) === 'profissional';
  const players = useAppStore((s) => s.players);
  const jogos = useJogoStore((s) => s.jogos);
  const live = useMatchStore((s) => s.live);
  const matches = useMatchStore((s) => s.matches);
  const [agora] = useState(() => Date.now());
  const comSessao = useSessaoSalva();
  const gratis = useGratis();

  const { jogo, outros } = useMemo(() => {
    const prox = proximoJogo(jogos, agora);
    const outros = jogos.filter(
      (j) => j.status === 'aberto' && j.id !== prox?.id && new Date(`${j.date}T${j.time}`).getTime() >= agora,
    ).length;
    return { jogo: prox, outros };
  }, [jogos, agora]);

  const abertos = useVindosDoSite((s) => (jogo?.remoteId ? s.abertos[jogo.remoteId] : undefined));
  const esperaDoSite = abertos?.esperaNomes ?? [];

  // Jogo do Grátis: no app não há lista (a gestão é pelo site). O jogo criado
  // com o plano em dia segue com a lista até finalizar (089)
  const jogoGratis = useGratisNoJogo(jogo);

  if (hydrated && pro) return <Navigate to="/profissional/jogo" replace />;

  const dist = jogo ? vagasDoJogo(jogo, players) : null;
  const status = jogo ? statusDoJogo(jogo, { proximoId: jogo.id, jogoAoVivo: live?.jogoId ?? null, agora }) : null;
  const esperando = (jogo && dist ? players : []).flatMap((p) => {
    const s = dist?.situacao.get(p.id);
    if (!s || (s.tipo !== 'fila' && s.tipo !== 'espera' && s.tipo !== 'chamado')) return [];
    const posicao = 'posicao' in s ? (s.posicao as number) : 0;
    return [{ p, tipo: s.tipo, posicao }];
  });
  // Chamados primeiro, depois a ordem do grupo: a mesma lista da Confirmação
  esperando.sort((a, b) => (a.tipo === 'chamado' ? 0 : 1) - (b.tipo === 'chamado' ? 0 : 1) || a.posicao - b.posicao);
  // A espera do site também conta (31/12/2026: o Resumo não batia com a Confirmação)
  const naEspera = esperando.length + esperaDoSite.length;

  // Números do painel: as mesmas contas da Confirmação
  const vao = (jogo && dist ? players : []).filter((p) => {
    const t = dist?.situacao.get(p.id)?.tipo;
    return t === 'confirmado' || t === 'vaga';
  }).length;
  const sobrando = jogo?.vagas == null ? null : Math.max(0, jogo.vagas - vao);
  const paraResolver = (abertos?.aprovar ?? 0) + (abertos?.conferir ?? 0);
  const verLista = () => jogo && navigate(`/jogo/${jogo.id}?etapa=confirmar`);
  const temPartida = jogo ? matches.some((m) => m.jogoId === jogo.id) : false;
  // A ação da vez: o próximo passo do jogo, um botão só
  const acao: { texto: string; icone: React.ReactNode; ir: () => void } = !jogo
    ? { texto: '', icone: null, ir: () => {} }
    : jogoGratis
      ? { texto: 'Abrir o jogo', icone: <ChevronRight size={18} />, ir: () => navigate(`/jogo/${jogo.id}`) }
      : live?.jogoId === jogo.id
        ? { texto: 'Continuar a partida', icone: <Radio size={18} />, ir: () => navigate('/placar') }
        : paraResolver > 0
          ? { texto: `Resolver ${paraResolver === 1 ? 'o pedido' : `os ${paraResolver} pedidos`} do site`, icone: <ListChecks size={18} />, ir: verLista }
          : jogo.sorteio
            ? { texto: temPartida ? 'Ir para as partidas' : 'Começar a 1ª partida', icone: <PlayCircle size={18} />, ir: () => navigate(`/jogo/${jogo.id}?etapa=jogos`) }
            : jogo.listaFechada
              ? { texto: 'Sortear os times', icone: <Shuffle size={18} />, ir: () => navigate('/sortear', { state: { jogoId: jogo.id } }) }
              : vao === 0
                ? { texto: 'Convidar para o jogo', icone: <Send size={18} />, ir: () => navigate(`/jogo/${jogo.id}?etapa=lista`) }
                : { texto: 'Ver a confirmação', icone: <ListChecks size={18} />, ir: verLista };

  return (
    <div className="mx-auto flex min-h-full w-full max-w-lg flex-col px-4 pb-10 md:max-w-3xl md:px-8">
      <header className="safe-top flex flex-wrap items-center justify-between gap-3 pt-6 pb-4">
        <GrupoNoCabecalho />
        <h1 className="text-2xl font-bold tracking-tight">Resumo</h1>
      </header>

      {gratis && (
        <div className="mb-4">
          <PlanoVencidoDoGrupo />
        </div>
      )}

      {!jogo || !dist ? (
        gratis ? null : <section className="rounded-2xl border border-ink-800 bg-ink-900 p-5 text-center">
          <CalendarDays className="mx-auto text-ink-500" size={28} />
          <p className="mt-2 font-semibold text-ink-100">Nenhum jogo marcado</p>
          <p className="mt-1 text-sm text-ink-400">Crie o próximo jogo para mandar o convite e receber as confirmações.</p>
          <Button className="mt-4 w-full" onClick={() => navigate('/amador?novo=1')}>
            <CalendarPlus size={18} /> Novo jogo
          </Button>
        </section>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Próximo jogo */}
          <section className="rounded-2xl border border-brand-500/40 bg-ink-900 p-4">
            {/* Selo numa linha própria: ao lado, apertava dia, hora e local
                no celular (print do Guilherme, 31/12/2026) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-brand-300 uppercase">Próximo jogo</p>
              {status && <SeloStatus status={status} fase={faseNaTela(jogo)} />}
            </div>
            <p className="mt-1 text-lg font-bold text-ink-50">{dia(jogo)}</p>
            <p className="flex items-center gap-1.5 text-sm whitespace-nowrap text-ink-300">
              <Clock size={14} className="shrink-0" /> {horarioDoJogo(jogo)}
            </p>
            {jogo.place && <LocalComMapa place={jogo.place} className="mt-0.5 block truncate text-sm text-ink-300" />}
            {jogoGratis && (
              <p className="mt-3 text-sm text-ink-400">Divulgação no site · os inscritos falam direto com você</p>
            )}
          </section>

          {/* Painel (31/12/2026, "Resumo como painel"): só números, cada um
              leva à Confirmação, e a ação da vez embaixo. Aprovar e conferir
              ficam na Confirmação, num lugar só */}
          {!jogoGratis && (
            <section className="grid grid-cols-2 gap-2">
              <Numero valor={vao} rotulo={vao === 1 ? 'vai' : 'vão'} leitura={vao === 0 ? 'Ninguém confirmou ainda' : 'confirmados com vaga'} onClick={verLista} />
              <Numero
                valor={sobrando == null ? '∞' : sobrando}
                rotulo={sobrando === 1 ? 'vaga sobrando' : 'vagas sobrando'}
                leitura={sobrando == null ? 'Jogo sem limite de vagas' : sobrando === 0 ? 'Jogo cheio' : `de ${jogo.vagas} vagas`}
                destaque={sobrando === 0 ? 'neutro' : undefined}
                onClick={verLista}
              />
              <Numero
                valor={naEspera}
                rotulo="na lista de espera"
                leitura={naEspera === 0 ? 'Ninguém esperando vaga' : esperaDoSite.length > 0 ? `${esperaDoSite.length} pelo site` : 'esperando vaga'}
                destaque={naEspera > 0 ? 'atencao' : undefined}
                onClick={verLista}
              />
              <Numero
                valor={paraResolver}
                rotulo={paraResolver === 1 ? 'pedido do site' : 'pedidos do site'}
                leitura={
                  paraResolver === 0
                    ? 'Nada para aprovar'
                    : [abertos?.aprovar ? `${abertos.aprovar} para aprovar` : '', abertos?.conferir ? `${abertos.conferir} Pix para conferir` : '']
                        .filter(Boolean)
                        .join(' · ')
                }
                destaque={paraResolver > 0 ? 'atencao' : undefined}
                onClick={verLista}
              />
            </section>
          )}
          {comSessao && !jogoGratis && (
            <Suspense fallback={null}>
              <LeitorDosPedidos jogo={jogo} />
            </Suspense>
          )}

          {/* A ação da vez */}
          {!jogoGratis && (
            <Button className="w-full" size="lg" onClick={acao.ir}>
              {acao.icone} {acao.texto}
            </Button>
          )}

          <button
            onClick={() => navigate(`/jogo/${jogo.id}`)}
            className="flex min-h-12 items-center justify-between rounded-xl border border-ink-800 bg-ink-900 px-4 text-sm font-semibold text-ink-100"
          >
            Abrir o jogo: convite, sorteio e partida <ChevronRight size={18} className="text-ink-400" />
          </button>
          <button
            onClick={() => navigate('/amador')}
            className="flex min-h-12 items-center justify-between rounded-xl border border-ink-800 bg-ink-900 px-4 text-sm font-semibold text-ink-100"
          >
            {outros > 0 ? `Agenda · mais ${outros} ${outros === 1 ? 'jogo marcado' : 'jogos marcados'}` : 'Agenda'}
            <ChevronRight size={18} className="text-ink-400" />
          </button>
        </div>
      )}
    </div>
  );
}
