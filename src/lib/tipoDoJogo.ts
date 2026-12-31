import { diaDaPromocao } from '@/lib/promocao';
import { SPORTS, soBusca } from '@/lib/sports';
import { formatBRL } from '@/lib/utils';
import type { QuemPaga, SportId } from '@/types';

/**
 * As opções do jogo amador (migração 064, pedido do Guilherme em 20/12/2026)
 * em palavras, iguais no convite do WhatsApp e no link do atleta: tipo
 * (mensal ou diário), valor e lista (de espera ou aberta).
 */
export interface OpcoesDoJogo {
  avulso?: boolean;
  /** Diário (109): quem paga; nulo = todos */
  cobraDe?: QuemPaga | null;
  /** Valor do jogo; nulo = sem valor próprio (vale o de Ajustes, que aqui não se sabe) */
  valorCents?: number | null;
  /** Falso = o jogo não cobra */
  cobraDiaria?: boolean;
  promoverEm?: string | null;
  /** Raquete (25/12/2026): a linha do tipo leva o esporte ("🎾 Tênis · Jogo mensal") */
  sport?: SportId;
  /** Quadra ou areia (102); ausente = não informado */
  piso?: 'quadra' | 'areia' | null;
}

/** O começo da linha do tipo: 🏐 no vôlei (como sempre), o esporte na raquete */
export function marcaDoEsporte(sport?: SportId | null): string {
  return sport && soBusca(sport) ? `${SPORTS[sport].emoji} ${SPORTS[sport].name} ·` : '🏐';
}

/** Mensal ou diário (Guilherme, 30/12/2026; antes "semanal" e "avulso") */
export function tipoDoJogo(o: OpcoesDoJogo): string {
  return o.avulso ? 'Jogo diário' : 'Jogo mensal';
}

/**
 * Quem paga o valor do jogo (109). Mensal: só o convidado, porque o
 * mensalista já paga a mensalidade (regra aceita pelo Guilherme para não
 * cobrar duas vezes). Diário: a escolha do administrador; sem ela, todos.
 */
export function quemPaga(o: Pick<OpcoesDoJogo, 'avulso' | 'cobraDe'>): QuemPaga {
  return o.avulso ? (o.cobraDe ?? 'todos') : 'convidados';
}

/** Este atleta paga o valor deste jogo? */
export function pagaNoJogo(o: Pick<OpcoesDoJogo, 'avulso' | 'cobraDe'>, kind?: 'mensalista' | 'convidado'): boolean {
  const q = quemPaga(o);
  if (q === 'todos') return true;
  return q === 'convidados' ? kind === 'convidado' : kind !== 'convidado';
}

/** "para todos (mensalistas e convidados)" / "só para convidados" / "só para mensalistas" */
export function paraQuem(o: Pick<OpcoesDoJogo, 'avulso' | 'cobraDe'>): string {
  const q = quemPaga(o);
  return q === 'todos' ? 'para todos (mensalistas, membros e visitantes)' : q === 'convidados' ? 'só para membros e visitantes' : 'só para mensalistas';
}

/** "Quadra" / "Areia" (102); null sem a marca ou na raquete */
export function pisoDoJogo(o: OpcoesDoJogo): string | null {
  if (o.sport && soBusca(o.sport)) return null;
  return o.piso === 'areia' ? 'Areia' : o.piso === 'quadra' ? 'Quadra' : null;
}

/**
 * Quem paga, sem dúvida (Guilherme, 27/12/2026: "o valor se será para todos
 * ou somente convidados"): "R$ 25,00 só para convidados" /
 * "R$ 30,00 para todos (mensalistas e convidados)" / "Sem cobrança"
 */
export function valorDoJogo(o: OpcoesDoJogo): string | null {
  if (o.cobraDiaria === false) return 'Sem cobrança';
  if (!o.valorCents) return null;
  return `${formatBRL(o.valorCents)} ${paraQuem(o)}`;
}

/** As linhas curtas da imagem da lista (sem emoji: o canvas nem sempre os tem) */
export function detalhesParaALista(o: OpcoesDoJogo): string[] {
  const piso = pisoDoJogo(o);
  const valor = valorDoJogo(o);
  return [[piso, tipoDoJogo(o)].filter(Boolean).join(' · '), ...(valor ? [`Valor: ${valor}`] : [])];
}

/** "Lista de espera: convidados entram domingo (27/12) às 18h" ou "Lista aberta" */
export function listaDoJogoEmPalavras(o: OpcoesDoJogo, agora = Date.now()): string {
  if (o.promoverEm && new Date(o.promoverEm).getTime() > agora) {
    return `Mensalistas primeiro: membros e visitantes entram ${diaDaPromocao(o.promoverEm)}`;
  }
  return 'Lista aberta';
}

/**
 * O que o convite diz ao convidado (Guilherme, 27/12/2026): com a lista aberta ele
 * confirma direto; só na lista de espera é que "coloca o nome na lista de espera"
 */
export function chamadaDoConvidado(o: OpcoesDoJogo, agora = Date.now()): string {
  return o.promoverEm && new Date(o.promoverEm).getTime() > agora
    ? 'coloque seu nome na lista de espera.'
    : 'coloque seu nome e confirme presença.';
}

/** As linhas do convite do WhatsApp */
export function linhasDasOpcoes(o: OpcoesDoJogo): string[] {
  const valor = valorDoJogo(o);
  const piso = pisoDoJogo(o);
  return [
    `${marcaDoEsporte(o.sport)} ${tipoDoJogo(o)}${piso ? ` · ${piso}` : ''}`,
    ...(valor ? [`💰 ${valor}`] : []),
    `📋 ${listaDoJogoEmPalavras(o)}`,
  ];
}
