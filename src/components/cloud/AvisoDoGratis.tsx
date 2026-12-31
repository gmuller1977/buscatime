import { CalendarPlus, Lock, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useNavigate } from 'react-router-dom';

/**
 * Plano Grátis (migração 086, pedido do Guilherme em 25/12/2026: "penso no
 * grátis somente divulgar vagas (...) a confirmação no app será pago"). A
 * pelada sem plano cria jogos e divulga as vagas no site; quem se inscreve
 * recebe o WhatsApp do organizador. O resto é do plano Amador.
 */
export function AvisoDoGratis() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate('/ajustes/plano')}
      className="mt-2 flex w-full items-start gap-2.5 rounded-xl border border-ink-700 bg-ink-900 px-3 py-2.5 text-left active:bg-ink-800"
    >
      <Sparkles size={16} className="mt-0.5 shrink-0 text-brand-400" />
      <span className="min-w-0 text-xs leading-relaxed text-ink-300">
        <span className="block text-sm font-semibold text-ink-50">Grupo no plano Grátis</span>
        Você monta a agenda com jogos avulsos e divulga as vagas no site; quem se inscreve fala com você pelo
        WhatsApp ou pela conversa no site, e você combina e cobra cada um direto. Atletas, lista de presença, confirmação, sorteio, placar e financeiro são do plano
        Amador.{' '}
        <span className="font-semibold text-brand-300">Ver a assinatura</span>
      </span>
    </button>
  );
}

/**
 * No lugar de um recurso do plano Amador, quando o grupo está no Grátis.
 * `titulo` diz o que está travado; o toque leva à Assinatura.
 */
export function SoNoAmador({ titulo, texto }: { titulo: string; texto?: string }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate('/ajustes/plano')}
      className="flex w-full items-start gap-2.5 rounded-xl border border-dashed border-ink-700 px-3 py-3 text-left active:bg-ink-900"
    >
      <Lock size={15} className="mt-0.5 shrink-0 text-ink-500" />
      <span className="min-w-0 text-xs leading-relaxed text-ink-400">
        <span className="block text-sm font-semibold text-ink-200">{titulo}</span>
        {texto ?? 'É do plano Amador. Seu grupo está no Grátis.'}{' '}
        <span className="font-semibold text-brand-300">Ver a assinatura</span>
      </span>
    </button>
  );
}

/**
 * Grupo que venceu o plano (31/12/2026, Guilherme "Ok": "grupo vencido igual
 * à agenda grátis"). A agenda do site tem o que o Grátis precisa (inscritos,
 * confirmar, vagas que lotam sozinhas, placar no fim); o grupo vencido tinha
 * menos que ela. Jogo novo vai para lá; os jogos do grupo ficam guardados.
 */
/** `semPublicar`: na Agenda o "Novo jogo" já leva a publicar no site */
export function PlanoVencidoDoGrupo({ semPublicar = false }: { semPublicar?: boolean }) {
  const navigate = useNavigate();
  return (
    <section className="mt-2 rounded-2xl border border-brand-500/40 bg-ink-900 p-4">
      <p className="flex items-center gap-1.5 text-[15px] font-bold text-ink-50">
        <Sparkles size={16} className="text-brand-400" /> O plano do grupo venceu
      </p>
      <p className="mt-1 text-sm leading-relaxed text-ink-300">
        Nada se perdeu: atletas, jogos e financeiro ficam guardados e voltam quando você assinar. Enquanto isso, divulgue
        os jogos de graça na sua agenda do site: lá você vê quem se inscreveu, confirma cada um, as vagas lotam sozinhas e
        o placar fica no fim.
      </p>
      {!semPublicar && (
        <Button className="mt-3 w-full" onClick={() => navigate('/publicar')}>
          <CalendarPlus size={18} /> Publicar jogo no site
        </Button>
      )}
      <div className={`${semPublicar ? 'mt-3' : 'mt-2'} flex gap-2`}>
        <Button variant="secondary" className="min-w-0 flex-1" onClick={() => navigate('/meus-jogos')}>
          Agenda do site
        </Button>
        <Button variant="secondary" className="min-w-0 flex-1" onClick={() => navigate('/ajustes/plano')}>
          Assinar
        </Button>
      </div>
    </section>
  );
}
