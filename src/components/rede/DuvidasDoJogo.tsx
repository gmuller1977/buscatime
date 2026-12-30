import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle } from 'lucide-react';
import { conversasDoJogo, type ResumoDaConversa } from '@/lib/rede/conversaNuvem';
import { cn, initials } from '@/lib/utils';

/**
 * Dúvidas de quem ainda não se inscreveu (migração 110, Guilherme,
 * 30/12/2026), para quem organiza: na página do jogo da agenda do site e no
 * Convite do jogo de grupo com plano. No Grátis do grupo elas já aparecem nas
 * conversas do cartão "Divulgação no site". Sem dúvidas (ou sem a 110), nada.
 * Traz o cliente do Supabase: carregar sob demanda.
 */
export default function DuvidasDoJogo({ eventId, volta }: { eventId: string; volta?: string }) {
  const [lista, setLista] = useState<ResumoDaConversa[]>([]);
  useEffect(() => {
    let vivo = true;
    const ler = () =>
      conversasDoJogo(eventId).then((l) => {
        if (vivo && l) setLista(l.filter((c) => c.situacao === 'duvida'));
      });
    void ler();
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void ler();
    }, 30_000);
    return () => {
      vivo = false;
      window.clearInterval(t);
    };
  }, [eventId]);

  if (lista.length === 0) return null;
  const novas = lista.reduce((n, c) => n + c.naoLidas, 0);
  return (
    <section className="mt-4 rounded-2xl border border-sky-500/30 bg-ink-900 p-4">
      <p className="flex items-center gap-2 font-semibold text-ink-50">
        <HelpCircle size={18} className="text-sky-300" /> Dúvidas antes da inscrição
        {novas > 0 && <span className="text-sm font-normal text-sky-300">· {novas} {novas === 1 ? 'nova' : 'novas'}</span>}
      </p>
      <p className="mt-0.5 text-xs text-ink-400">Quem viu o jogo no site e quer perguntar antes de se inscrever.</p>
      <ul className="mt-2 divide-y divide-ink-800">
        {lista.map((c) => (
          <li key={c.pedidoId}>
            <Link
              to={`/conversa/${c.pedidoId}${volta ? `?volta=${volta}` : ''}`}
              className="flex items-center gap-3 py-2.5"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink-800 text-xs font-bold text-ink-100">
                {initials(c.nome)}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block truncate text-sm', c.naoLidas ? 'font-bold text-ink-50' : 'font-semibold text-ink-200')}>
                  {c.nome}
                </span>
                <span className={cn('block truncate text-xs', c.naoLidas ? 'text-ink-200' : 'text-ink-400')}>
                  {c.ultimaMinha ? 'Você: ' : ''}
                  {c.ultima}
                </span>
              </span>
              {c.naoLidas > 0 && (
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold text-white">
                  {c.naoLidas}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
