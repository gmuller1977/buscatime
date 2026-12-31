import { lazy, Suspense, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { CalendarDays, CalendarPlus, ChevronRight, Clock, ListChecks, Users } from 'lucide-react';
import { GrupoNoCabecalho } from '@/components/ui/TrocaDeGrupo';
import { Button } from '@/components/ui/Button';
import { SeloStatus } from '@/components/jogo/SeloStatus';
import { VagasDoJogo } from '@/components/jogo/VagasDoJogo';
import { LocalComMapa } from '@/components/jogo/CampoLocal';
import { useAppStore } from '@/store/useAppStore';
import { useJogoStore } from '@/store/useJogoStore';
import { useMatchStore } from '@/store/useMatchStore';
import { useHydrated } from '@/store/useHydrated';
import { useSessaoSalva } from '@/lib/sessao';
import { horarioDoJogo, proximoJogo, statusDoJogo } from '@/lib/jogo';
import { faseNaTela } from '@/lib/promocao';
import { vagasDoJogo } from '@/lib/vagas';
import { nomeDeExibicao } from '@/lib/nome';
import { useVindosDoSite } from '@/store/useVindosDoSite';
import { useGratis, useGratisNoJogo } from '@/store/usePlano';
import { PlanoVencidoDoGrupo } from '@/components/cloud/AvisoDoGratis';
import type { Jogo } from '@/types';

const PedidosDoSite = lazy(() =>
  import('@/components/cloud/PedidosDoSite').then((m) => ({ default: m.PedidosDoSite })),
);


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

  const esperaDoSite =
    useVindosDoSite((s) => (jogo?.remoteId ? s.abertos[jogo.remoteId]?.esperaNomes : undefined)) ?? [];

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
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-brand-300 uppercase">Próximo jogo</p>
                <p className="mt-1 text-lg font-bold text-ink-50">{dia(jogo)}</p>
                <p className="flex items-center gap-1.5 text-sm text-ink-300">
                  <Clock size={14} /> {horarioDoJogo(jogo)}
                  {jogo.place && <span className="text-ink-500">·</span>}
                  {jogo.place && <LocalComMapa place={jogo.place} className="truncate" />}
                </p>
              </div>
              {status && <SeloStatus status={status} fase={faseNaTela(jogo)} />}
            </div>
            {jogoGratis ? (
              <p className="mt-3 text-sm text-ink-400">Divulgação no site · os inscritos falam direto com você</p>
            ) : (
              <>
                <VagasDoJogo jogo={jogo} players={players} dist={dist} />
                <Button variant="secondary" className="mt-3 w-full" onClick={() => navigate(`/jogo/${jogo.id}?etapa=confirmar`)}>
                  <ListChecks size={18} /> Confirmação e lista
                </Button>
              </>
            )}
          </section>

          {/* Lista de espera: a do grupo e a do site, como na Confirmação */}
          {!jogoGratis && naEspera > 0 && (
            <section className="rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4">
              <p className="flex items-center gap-1.5 font-semibold text-amber-200">
                <Users size={16} /> Lista de espera · {naEspera}
              </p>
              <ol className="mt-2 flex flex-col gap-1 text-sm">
                {esperando.map(({ p, tipo, posicao }) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-ink-100">
                      {tipo === 'chamado' ? '🔔 ' : posicao ? `${posicao}. ` : ''}
                      {nomeDeExibicao(p)}
                    </span>
                    <span className="shrink-0 text-xs text-ink-400">
                      {tipo === 'chamado' ? 'chamado · ' : ''}
                      {p.kind === 'convidado' ? 'membro' : 'mensalista'}
                    </span>
                  </li>
                ))}
                {esperaDoSite.map((nome, i) => (
                  <li key={`site-${nome}-${i}`} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-ink-100">{nome}</span>
                    <span className="shrink-0 text-xs text-brand-300">visitante · site</span>
                  </li>
                ))}
              </ol>
              <button
                onClick={() => navigate(`/jogo/${jogo.id}?etapa=confirmar`)}
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-1 rounded-xl border border-amber-400/40 text-sm font-semibold text-amber-200"
              >
                Ver a lista de espera <ChevronRight size={16} />
              </button>
            </section>
          )}

          {/* Pedidos do site: aprovar, recebi o Pix, recusar, na própria tela */}
          {comSessao && !jogoGratis && (
            <Suspense fallback={null}>
              <PedidosDoSite jogo={jogo} esperaFora />
            </Suspense>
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
