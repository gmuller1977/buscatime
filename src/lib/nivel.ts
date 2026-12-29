import type { SkillLevel, SportId } from '@/types';
import { eEvento } from '@/lib/sports';

/** Nome e explicação de cada nível (1 a 5), para o adm e o atleta não
 *  ficarem em dúvida entre um número e outro. O sorteio continua usando o
 *  número. */
export const NIVEIS: Record<SkillLevel, { nome: string; descricao: string }> = {
  1: { nome: 'Aprendiz', descricao: 'Está começando e ainda aprende os fundamentos.' },
  2: { nome: 'Iniciante', descricao: 'Conhece as regras, mas erra bastante e perde o ritmo.' },
  3: { nome: 'Intermediário', descricao: 'Tem boa noção de jogo e se posiciona bem, mas oscila.' },
  4: { nome: 'Avançado', descricao: 'Joga com regularidade, lê bem o jogo e mantém o ritmo.' },
  5: { nome: 'Competitivo', descricao: 'Joga forte, com consistência e poucos erros.' },
};

/**
 * Padel: as categorias dos torneios do Brasil (COBRAPA e Liga Brasileira:
 * 6ª a mais baixa, depois 5ª, 4ª, 3ª, 2ª e Profissional), mais "Iniciante"
 * para quem nunca jogou torneio. Decisão do Guilherme (29/12/2026, "Sim,
 * usar categorias"). Mesmo número de 1 a 5 do banco, sem migração: o padel
 * gravado antes com 2/3/4 (Iniciante/Intermediário/Avançado) passa a ler
 * 6ª/5ª/4ª.
 */
export const NIVEIS_PADEL: Record<SkillLevel, { nome: string; descricao: string }> = {
  1: { nome: 'Iniciante', descricao: 'Está começando ou nunca jogou torneio.' },
  2: { nome: '6ª categoria', descricao: 'Joga com frequência, já sustenta a troca de bolas e usa o vidro.' },
  3: { nome: '5ª categoria', descricao: 'Bom controle, saída de parede e voleio; joga torneios de clube.' },
  4: { nome: '4ª categoria', descricao: 'Jogo consistente, bandeja e posicionamento em dupla bem feitos.' },
  5: { nome: '3ª ou acima', descricao: 'Joga torneios fortes (3ª, 2ª, 1ª ou profissional).' },
};

/** Eventos (corrida, bike, caminhada, trilha, outra; 29/12/2026): ritmo, não jogo */
export const NIVEIS_EVENTO: Record<SkillLevel, { nome: string; descricao: string }> = {
  ...NIVEIS,
  2: { nome: 'Iniciante', descricao: 'Está começando: ritmo leve, sem pressa.' },
  3: { nome: 'Intermediário', descricao: 'Pratica com frequência: ritmo moderado.' },
  4: { nome: 'Avançado', descricao: 'Treina sempre: ritmo forte e distâncias maiores.' },
};

/** Os níveis que o cadastro oferece em cada esporte */
export function niveisDoEsporte(sport: SportId | null | undefined): SkillLevel[] {
  if (sport === 'padel') return [1, 2, 3, 4, 5];
  if (eEvento(sport)) return [2, 3, 4];
  // Tênis e beach tennis: três níveis (pedido do Guilherme, 25/12/2026)
  if (sport === 'tenis' || sport === 'beach_tenis') return [2, 3, 4];
  return [1, 2, 3, 4, 5];
}

/** Nome e explicação do nível no esporte (o padel fala em categoria) */
export function nivelDoEsporte(n: number, sport?: SportId | null): { nome: string; descricao: string } {
  const k = Math.min(5, Math.max(1, Math.round(n))) as SkillLevel;
  return (sport === 'padel' ? NIVEIS_PADEL : eEvento(sport) ? NIVEIS_EVENTO : NIVEIS)[k];
}

export function nomeDoNivel(n: number, sport?: SportId | null): string {
  return nivelDoEsporte(n, sport).nome;
}
