import { ESPORTES_ATIVOS, MODALIDADES_DE_EVENTO, SPORTS, nomeDaModalidade, soBusca } from '@/lib/sports';
import type { SportId } from '@/types';
import type { Formato, JogoAberto } from '@/lib/rede/demo';

/**
 * Esporte do jogo no site (migração 085, pedido do Guilherme em 25/12/2026):
 * vôlei e raquete (tênis, beach tennis, padel); desde 29/12/2026 (104) também
 * os eventos de outras modalidades (corrida, bike, caminhada, trilha, futebol,
 * outra). Jogo sem esporte (banco sem a 085, exemplos) é vôlei.
 */
export function esporteDoJogo(j: Pick<JogoAberto, 'esporte'>): SportId {
  return j.esporte && SPORTS[j.esporte] ? j.esporte : 'volei';
}

/** Os esportes que a busca oferece no filtro: os dos grupos e os dos eventos */
export const ESPORTES_DA_BUSCA = [...ESPORTES_ATIVOS, ...MODALIDADES_DE_EVENTO.filter((id) => !ESPORTES_ATIVOS.includes(id))]
  .map((id) => SPORTS[id]);

/** Os da ficha do atleta: sem a "Outra modalidade", que não diz nada sozinha */
export const ESPORTES_DA_FICHA = ESPORTES_DA_BUSCA.filter((s) => s.id !== 'outro');

/** "🎾 Tênis", "🏅 Remo" — o selo do cartão */
export function seloDoEsporte(j: Pick<JogoAberto, 'esporte' | 'modalidade'>): string {
  const id = esporteDoJogo(j);
  return `${SPORTS[id].emoji} ${nomeDaModalidade(id, j.modalidade)}`;
}

/** Só o emoji e só o nome, para o ícone grande do cartão (Guilherme, 30/12/2026) */
export function emojiDoEsporte(j: Pick<JogoAberto, 'esporte' | 'modalidade'>): string {
  return SPORTS[esporteDoJogo(j)].emoji;
}
export function nomeDoEsporte(j: Pick<JogoAberto, 'esporte' | 'modalidade'>): string {
  const id = esporteDoJogo(j);
  return nomeDaModalidade(id, j.modalidade);
}

/** Na raquete o formato é "Simples"/"Dupla"; no vôlei, "6x6" etc.; evento não tem */
export function nomeDoFormato(f: Formato): string {
  return f === 'simples' ? 'Simples' : f === 'dupla' ? 'Dupla' : f === 'livre' ? '' : f;
}

/** Quadra/areia só diz algo no vôlei; na raquete o esporte já diz; evento não tem */
export function mostraPiso(j: Pick<JogoAberto, 'esporte'> & { formato?: Formato }): boolean {
  return !soBusca(esporteDoJogo(j)) && j.formato !== 'livre';
}
