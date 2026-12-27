import { Link } from 'react-router-dom';
import { ArrowRight, Check, Trophy, Users } from 'lucide-react';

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
        itens={[
          'Lista que se confirma sozinha',
          'Vagas cheias com quem procura jogo perto',
          'Pix cobrado sem você correr atrás',
        ]}
        chamada="Ver como funciona"
      />
      <Cartao
        para="/planos/profissional"
        icone={<Trophy size={20} />}
        selo="Profissional · para técnicos e times"
        pergunta="Você sabe onde o seu time perde pontos?"
        itens={[
          'Convocação e escalação no celular',
          'Scout ao vivo, ponto a ponto',
          'A evolução de cada atleta em números',
        ]}
        chamada="Descobrir"
      />
    </div>
  );
}

function Cartao({ para, icone, selo, pergunta, itens, chamada }: {
  para: string; icone: React.ReactNode; selo: string; pergunta: string; itens: string[]; chamada: string;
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
      <ul className="mt-3 flex-1 space-y-1.5 text-[15px] text-ink-200">
        {itens.map((t) => (
          <li key={t} className="flex gap-2">
            <Check size={16} className="mt-1 shrink-0 text-brand-400" /> {t}
          </li>
        ))}
      </ul>
      <span className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-bold text-brand-300">
        {chamada} <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
