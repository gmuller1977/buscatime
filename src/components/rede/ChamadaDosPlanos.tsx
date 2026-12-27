import { Link } from 'react-router-dom';
import { ArrowRight, Trophy, Users } from 'lucide-react';

/**
 * Os dois cartões de entrada dos planos, sem preço (Guilherme, 27/12/2026:
 * "não mostrar o valor", "uma rápida descrição persuasiva para gerar
 * curiosidade e ser clicada", cada botão leva a uma landing page diferente).
 * O preço fica só em /planos/amador e /planos/profissional.
 * Usado em /planos e na tela Grupos do site, para quem ainda não tem plano.
 */
export function ChamadaDosPlanos() {
  return (
    <div className="space-y-3 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
      <Cartao
        para="/planos/amador"
        icone={<Users size={20} />}
        selo="Amador · para quem organiza a turma"
        pergunta="Ainda cobra Pix e monta a lista na mão?"
        texto="Veja como o seu jogo se organiza sozinho e ainda enche as vagas com quem procura jogo perto."
        chamada="Ver como funciona"
      />
      <Cartao
        para="/planos/profissional"
        icone={<Trophy size={20} />}
        selo="Profissional · para técnicos e times"
        pergunta="Você sabe onde o seu time perde pontos?"
        texto="Convocação, escalação e scout ao vivo no celular, na beira da quadra. Descubra o que os números mostram."
        chamada="Descobrir"
      />
    </div>
  );
}

function Cartao({ para, icone, selo, pergunta, texto, chamada }: {
  para: string; icone: React.ReactNode; selo: string; pergunta: string; texto: string; chamada: string;
}) {
  return (
    <Link
      to={para}
      className="group flex flex-col rounded-2xl border border-ink-800 bg-gradient-to-br from-brand-500/15 via-ink-900 to-ink-900 p-5 transition-colors hover:border-brand-500/60 active:scale-[0.99]"
    >
      <span className="flex items-center gap-2 text-xs font-bold tracking-wide text-brand-300 uppercase">
        <span className="flex size-8 items-center justify-center rounded-xl bg-brand-500/15">{icone}</span>
        {selo}
      </span>
      <span className="mt-3 block text-xl leading-snug font-extrabold text-ink-50">{pergunta}</span>
      <span className="mt-1.5 block flex-1 text-sm leading-relaxed text-ink-300">{texto}</span>
      <span className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-bold text-brand-300">
        {chamada} <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
